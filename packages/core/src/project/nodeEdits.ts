import type { ChapterDocument, Environment, ProjectDocument, StoredNode } from '../format/storyFormat'
import { flattenStoredNodes, innerListsOf, mapInnerLists, textsShownBy } from '../format/storyNodes'
import { storeImport } from '../storing/storeImport'
import type { ImportProblem } from '../importer/importTypes'
import type { PageLayout } from '../pagination/paginate'
import { insertNodes, replaceNode, type DropSlot } from '../storyboard/storyboard'
import type { KnownNames } from '../importer/knownNames'
import type { StoryWords } from '../storyboard/storyWords'
import { withoutCutPageOpenings } from './cutPageOpenings'
import { previewImport, type ImportPreview } from './importEdits'
import { knownNamesFor } from './importNames'

/**
 * Editing in the storyboard: a page (or a marker) is edited as the text that imports into it, and
 * new pages are written the same way. The text may become several nodes: a page grown too long is
 * cut as an import would, a new name creates a character.
 */
/** A page or block replaced, pages inserted at a slot, or the whole chapter written anew, its Text view. */
export type NodeEditTarget = { type: 'replace'; nodeId: string } | { type: 'insert'; slot: DropSlot } | { type: 'whole' }

/**
 * An edit refused: `editedNodeGone` when the node replaced left its chapter while it was edited. Its
 * message names the code, for code and tests; Cyberdeck words the problem.
 */
export class NodeEditError extends Error {
    constructor(readonly code: 'editedNodeGone') {
        super(`Edit refused: ${code}`)
        this.name = 'NodeEditError'
    }
}

/** Whether the place edited lies inside a loop, where `[break]` belongs. */
function editsInsideLoop(chapter: ChapterDocument, target: NodeEditTarget): boolean {
    const search = (nodes: readonly StoredNode[], isInLoop: boolean): boolean | null => {
        for (const node of nodes) {
            if (target.type === 'replace' && node.id === target.nodeId) {
                return isInLoop
            }

            for (const list of innerListsOf(node)) {
                const isListInLoop = isInLoop || node.type === 'loop'

                if (target.type === 'insert' && list.id === target.slot.containerId) {
                    return isListInLoop
                }
                const found = search(list.nodes, isListInLoop)

                if (found !== null) {
                    return found
                }
            }
        }
        return null
    }

    return search(chapter.nodes, false) ?? false
}

/** Previews the text against the project. `chapters` are its documents, scenes included. */
export function previewNodeEdit(
    text: string,
    project: ProjectDocument,
    chapters: readonly ChapterDocument[],
    chapterId: string,
    target: NodeEditTarget,
    layout: PageLayout,
    words: StoryWords,
    knownNames?: KnownNames,
): ImportPreview {
    const chapter = chapters.find(candidate => candidate.id === chapterId)
    const imported = previewImport(text, project, layout, {
        isInsideLoop: chapter !== undefined && editsInsideLoop(chapter, target),
        scenes: chapters,
        knownNames: knownNames ?? knownNamesForEdit(project, chapters, chapterId, target, words),
    })
    const preview = chapter === undefined
        ? imported
        : { ...imported, problems: withoutCutPageOpenings(imported.problems, project, [chapter], layout, imported.language) }
    // A page edited lies inside a chapter: a heading or a condition on the whole chapter has no place there.
    const onlyIfLine = preview.result.chapters.some(edited => edited.condition !== undefined)
        ? text.split('\n').findIndex(line => /\[\s*only if\s*:/i.test(line))
        : -1

    if (onlyIfLine !== -1) {
        const misplaced: ImportProblem = { severity: 'error', code: 'onlyIfMisplaced', line: onlyIfLine + 1 }

        return { ...preview, problems: [...preview.problems, misplaced].sort((first, second) => first.line - second.line), hasErrors: true }
    }
    const headingLine = text.split('\n').findIndex(line => line.trimStart().startsWith('#'))

    if (headingLine === -1) {
        return preview
    }
    const heading: ImportProblem = { severity: 'error', code: 'chapterHeadingInEdit', line: headingLine + 1 }

    return { ...preview, problems: [...preview.problems, heading].sort((first, second) => first.line - second.line), hasErrors: true }
}

/** The project's names as an edit at this place may use them: worked out once for an edit, not on every key typed. */
export function knownNamesForEdit(
    project: ProjectDocument,
    chapters: readonly ChapterDocument[],
    chapterId: string,
    target: NodeEditTarget,
    words: StoryWords,
): KnownNames {
    const edited = target.type === 'replace'
        ? { documentId: chapterId, nodeId: target.nodeId }
        : target.type === 'whole' ? { documentId: chapterId } : undefined

    return knownNamesFor(project, { documents: chapters, words, ...(edited === undefined ? {} : { replacing: edited }) })
}

/**
 * Stores the edit in the chapter. The first node keeps the identifier of the one it replaces when
 * it is of the same kind, so that saves on that page stay valid.
 */
export function applyNodeEdit(
    preview: ImportPreview,
    project: ProjectDocument,
    chapters: readonly ChapterDocument[],
    chapterId: string,
    target: NodeEditTarget,
    environment: Environment,
): { project: ProjectDocument; chapter: ChapterDocument; nodeIds: string[] } {
    if (preview.hasErrors) {
        throw new Error('The text has errors: fix them first')
    }
    const chapter = chapters.find(candidate => candidate.id === chapterId)

    if (chapter === undefined) {
        throw new Error(`No chapter ${chapterId} in the project`)
    }
    const now = environment.now()
    const stored = storeImport(preview.result, project, { fileName: null }, environment, preview.knownScenes)
    let nodes: StoredNode[] = stored.chapters.flatMap(storedChapter => storedChapter.nodes)

    let edited: ChapterDocument

    if (target.type === 'replace') {
        const replaced = flattenStoredNodes(chapter.nodes).find(node => node.id === target.nodeId)

        if (replaced === undefined) {
            throw new NodeEditError('editedNodeGone')
        }
        const [first, ...others] = nodes

        if (first !== undefined && first.type === replaced.type) {
            nodes = [{ ...first, id: replaced.id }, ...others]
        }
        edited = replaceNode(chapter, target.nodeId, nodes, now)
    } else if (target.type === 'whole') {
        nodes = withIdentifiersKept(chapter.nodes, nodes)
        edited = { ...chapter, nodes, updatedAt: now }
    } else {
        edited = insertNodes(chapter, target.slot, nodes, now)
    }
    return {
        project: { ...stored.project, chapterOrder: project.chapterOrder, updatedAt: now },
        chapter: edited,
        nodeIds: nodes.map(node => node.id),
    }
}

/**
 * The chapter written anew keeps the identifiers of its pages and choices left as they were, matched
 * by their text, so that saves made on them still resume there.
 */
function withIdentifiersKept(before: readonly StoredNode[], after: StoredNode[]): StoredNode[] {
    const keyOf = (node: StoredNode) => node.type === 'page' ? `page ${node.speakerId ?? ''} ${node.text}`
        : node.type === 'choice' ? `choice ${node.decisionId} ${textsShownBy(node).join(' / ')}` : null
    const idsByKey = new Map<string, string[]>()

    for (const node of flattenStoredNodes(before)) {
        const key = keyOf(node)

        if (key !== null) {
            idsByKey.set(key, [...idsByKey.get(key) ?? [], node.id])
        }
    }
    const keep = (nodes: readonly StoredNode[]): StoredNode[] => nodes.map(node => {
        const key = keyOf(node)
        const id = key === null ? undefined : idsByKey.get(key)?.shift()
        const kept = id === undefined ? node : { ...node, id }

        return mapInnerLists(kept, list => keep(list.nodes))
    })

    return keep(after)
}
