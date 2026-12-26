import { firstLanguageOf } from '../format/languages'
import type { ChapterDocument, ProjectDocument, StoredNode, StoredPage } from '../format/storyFormat'
import { possibleValues, type PossibleValues } from '../format/textValues'
import { measuringValues } from '../pagination/measuringValues'
import type { PageLayout } from '../pagination/paginate'
import { splitClauses, splitSentences } from '../pagination/splitText'
import { textOfRange, wholeTextRange } from '../pagination/textRange'
import { chunkRanges, isWrittenWithoutSpaces, wrapLines } from '../pagination/wrapLines'
import { conditionText } from './conditionText'
import { globalDefinitionLines } from './definitionLines'
import { type NodeWriting, writeNode } from './nodeLines'

export interface TextExportOptions {
    /**
     * Declares every decision with its values first, for a text that becomes a new project. Left out
     * for chapters that go back into their project, where the decisions already exist.
     */
    declareDecisions: boolean
    /**
     * Scenes written after the chapters, as `# Scene: Name`. Any scene the chapters play is named
     * whether or not scenes are written.
     */
    scenes?: readonly ChapterDocument[]
    /** The project's scenes, to name those the chapters play when they are not written. */
    allScenes?: readonly ChapterDocument[]
    /**
     * The text box the pages were cut for. When it is given, the pages the import cut from one paragraph
     * are joined again, so that the text reads as it was written, for example to send to a translator.
     * Without it, each page is its own paragraph, which imports back cut exactly as it is.
     */
    paragraphsAsWrittenFor?: PageLayout
    /**
     * The language the chapters are written in, for the names players read. By default, the story's
     * first language.
     */
    language?: string
}

/**
 * Writes chapters back in the syntax they are imported from, with what was changed in Cyberdeck.
 * Importing the text gives the same story. Each page is its own paragraph, so that the import cuts
 * pages where they were. Directives written before a page stand on their own lines. Directives fired
 * during its text are written where the typewriter reaches them.
 */
export function exportText(project: ProjectDocument, chapters: readonly ChapterDocument[], options: TextExportOptions): string {
    const language = options.language ?? firstLanguageOf(project)
    const writer = new TextWriter(
        project,
        [...(options.allScenes ?? []), ...(options.scenes ?? [])],
        options.paragraphsAsWrittenFor === undefined ? null : pageJoiner(options.paragraphsAsWrittenFor, language, possibleValues(project)),
        language,
    )

    if (options.declareDecisions) {
        // The language is always written, so that a text sent to a translator comes back as a translation.
        writer.line(`[import: story ${language}]`)

        // Definitions of no chapter go above the first heading. Those of a chapter are written where they
        // are in it.
        for (const line of definitionLinesOfStory(project, [...chapters, ...(options.scenes ?? []), ...(options.allScenes ?? [])], language)) {
            writer.line(line)
        }
    } else {
        writer.line(`[import: ${chapters.length === 1 ? 'chapter' : 'story'} ${language}]`)
    }

    for (const chapter of chapters) {
        writer.line(chapter.title === null ? '#' : `# ${chapter.title}`)

        if (chapter.condition !== undefined) {
            writer.line(`[only if: ${conditionText(chapter.condition, project)}]`)
        }
        writer.nodes(chapter.nodes)
    }

    for (const scene of options.scenes ?? []) {
        writer.line(`# Scene: ${scene.title ?? ''}`)
        writer.nodes(scene.nodes)
    }
    return writer.text()
}

/**
 * The declarations a text needs to become a project again:
 * - the project's own;
 * - the decisions made by choices that the project does not hold any more;
 * - the styles drawn by the CSS alone, declared as `plain`, since the CSS stays in the project.
 */
function definitionLinesOfStory(project: ProjectDocument, documents: readonly ChapterDocument[], language: string): string[] {
    const drawnByCss = project.styles.filter(style => style.implicit === true && style.properties.length === 0)

    return [...globalDefinitionLines(project, documents, language), ...drawnByCss.map(style => `[style: ${style.name} = plain]`)]
}

/**
 * Nodes as the lines that import back into them. The storyboard shows these lines for editing a page
 * or a marker.
 */
export function nodesText(
    project: ProjectDocument,
    nodes: readonly StoredNode[],
    scenes: readonly ChapterDocument[] = [],
    language: string = firstLanguageOf(project),
): string {
    const writer = new TextWriter(project, scenes, null, language)

    writer.nodes(nodes)
    return writer.text().replace(/\n$/, '')
}

/**
 * Whether a page continues the paragraph of the one before it, found by the import's own rules in
 * reverse. The import fills a page sentence after sentence, and starts the next page only when the
 * next sentence does not fit.
 *
 * Take two pages of the same voice, the second with no note alone on a line before it. They were one
 * paragraph when the second page's first sentence would not have fitted on the first page. Had it
 * fitted, the import would have put it there, so they were two paragraphs.
 */
type PageJoiner = (previous: StoredPage, next: StoredPage) => boolean

/** The end of a sentence: its mark, then any closing quote or bracket. */
const SENTENCE_END = /[.!?…。！？][)"'»”’」』]*\s*$/u

/** The joiner of pages cut in a layout, each `{…}` measured as the widest of its `possible` values. */
export function pageJoiner(layout: PageLayout, language: string, possible: PossibleValues): PageJoiner {
    const measureText = measuringValues(layout.measureText, possible)

    return (previous, next) => {
        if (next.commandsBefore.length > 0 || previous.kind !== next.kind || previous.speakerId !== next.speakerId) {
            return false
        }
        const separator = isWrittenWithoutSpaces(language) ? '' : ' '
        const fits = (text: string) => wrapLines(text.trim(), layout.lineWidth, measureText, language).length <= layout.maxLines
        // The piece the import would have tried to add. It is the first sentence. When that is longer than
        // a page, it is the sentence's first clause. When that is longer too, it is the first word.
        const firstSentence = splitSentences(next.text, language)[0] ?? wholeTextRange(next.text)
        const firstClause = splitClauses(next.text, firstSentence)[0] ?? firstSentence
        // A first sentence that runs to the end of the page without ending was longer than a page. The
        // import cut it, and tried its first clause on the page before.
        const isCutSentence = firstSentence.end >= next.text.trimEnd().length && !SENTENCE_END.test(next.text)
        const piece = [...(isCutSentence ? [] : [firstSentence]), firstClause, chunkRanges(next.text, firstClause, language)[0] ?? firstClause]
            .map(range => textOfRange(next.text, range))
            .find(fits) ?? next.text

        return !fits(`${previous.text}${separator}${piece.trim()}`)
    }
}

/**
 * Two pages as the paragraph they were cut from. The text is joined as the language writes it, and
 * styles and notes move along with it.
 */
function joinedPages(first: StoredPage, second: StoredPage, separator: string): StoredPage {
    const offset = first.text.length + separator.length
    const shifted = (second.styles ?? []).map(span => ({ ...span, start: span.start + offset, end: span.end + offset }))
    // A style running to the end of the first page and from the start of the second is one span.
    const styles = [...(first.styles ?? [])]

    for (const span of shifted) {
        const last = styles.at(-1)

        if (last !== undefined && last.styleId === span.styleId && last.end === first.text.length && span.start === offset) {
            styles[styles.length - 1] = { ...last, end: span.end }
        } else {
            styles.push(span)
        }
    }
    return {
        ...first,
        text: `${first.text}${separator}${second.text}`,
        inlineCommands: [...first.inlineCommands, ...second.inlineCommands.map(command => ({ ...command, offset: command.offset + offset }))],
        ...(styles.length === 0 ? {} : { styles }),
    }
}

class TextWriter {
    private readonly lines: string[] = []
    private readonly writing: NodeWriting

    constructor(
        project: ProjectDocument,
        scenes: readonly ChapterDocument[],
        private readonly joins: PageJoiner | null = null,
        private readonly language: string = firstLanguageOf(project),
    ) {
        this.writing = {
            project,
            scenes,
            language,
            line: text => { this.line(text) },
            nodes: nodes => { this.nodes(nodes) },
        }
    }

    /** The nodes with the pages of one paragraph joined, when the text is written as it was. */
    private paragraphs(nodes: readonly StoredNode[]): readonly StoredNode[] {
        const joins = this.joins

        if (joins === null) {
            return nodes
        }
        const result: StoredNode[] = []
        // The last page as stored, which the next page is measured against. The page written may already
        // be joined.
        let lastPage: StoredPage | null = null

        for (const node of nodes) {
            const written = result.at(-1)

            if (node.type === 'page' && written?.type === 'page' && lastPage !== null && joins(lastPage, node)) {
                result[result.length - 1] = joinedPages(written, node, isWrittenWithoutSpaces(this.language) ? '' : ' ')
            } else {
                result.push(node)
            }
            lastPage = node.type === 'page' ? node : null
        }
        return result
    }

    line(text: string) {
        this.lines.push(text)
    }

    text(): string {
        return `${this.lines.join('\n')}\n`
    }

    nodes(nodes: readonly StoredNode[]) {
        for (const node of this.paragraphs(nodes)) {
            writeNode(node, this.writing)
        }
    }
}
