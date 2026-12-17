import { readZip } from '../archive/zip'
import { addDocxContent, DOCX_ELEMENTS, startDocxReading } from './docxReading'

/** A file refused as a Word document. Its message names the code, for code and tests; Cyberdeck words the problem. */
export class DocxError extends Error {
    constructor(readonly code: 'notDocx') {
        super(`Word document refused: ${code}`)
        this.name = 'DocxError'
    }
}

/**
 * The text of a Word document (`.docx`), one line per paragraph, ready for `importText`: what the
 * writer typed, as they see it in Word.
 *
 * - "Heading 1" paragraphs become chapter headings (`# Title`), recognised by the style's built-in
 *   name, which Word keeps in English whatever the language of its interface;
 * - list items get back the bullet Word took from them (`• `): a typed `- ` becomes a list, and
 *   `— Marie: …` must still read as dialogue;
 * - text Word cut into runs (formatting, spelling) is joined, even inside a `[tag]`;
 * - italic text is kept, between `[style: italic]` and `[style: none]`, in paragraphs of prose. It is
 *   not kept in headings, options, or lines of tags alone, and never inside a tag;
 * - deleted revisions, field codes, text boxes, comments and notes are left out.
 */
export async function docxToText(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
    let entries

    try {
        entries = new Map(readZip(bytes).map(entry => [entry.path, entry]))
    } catch {
        throw new DocxError('notDocx')
    }
    const documentEntry = entries.get('word/document.xml')

    if (documentEntry === undefined) {
        throw new DocxError('notDocx')
    }
    const decoder = new TextDecoder()
    const stylesEntry = entries.get('word/styles.xml')
    const headingStyleIds = stylesEntry === undefined ? new Set<string>() : chapterStyleIds(decoder.decode(await stylesEntry.read()))

    return paragraphsOf(decoder.decode(await documentEntry.read()), headingStyleIds).join('\n')
}

const TOKEN = /<(\/?)([\w:]+)((?:\s+[\w:]+="[^"]*")*)\s*(\/?)>|([^<]+)/g

/** Elements whose content is not part of the text the writer reads. */
const SKIPPED_ELEMENTS = new Set(['w:delText', 'w:instrText', 'w:txbxContent', 'w:footnoteReference', 'w:commentReference'])

/** Styles whose built-in name is "heading 1" or "title": their identifier is translated, their name is not. */
function chapterStyleIds(stylesXml: string): Set<string> {
    const ids = new Set<string>()

    for (const style of stylesXml.matchAll(/<w:style\b[^>]*w:styleId="([^"]*)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
        const name = /<w:name\s+w:val="([^"]*)"/.exec(style[2] ?? '')?.[1]?.toLowerCase()

        if (name === 'heading 1' || name === 'title') {
            ids.add(style[1] ?? '')
        }
    }
    return ids
}

function paragraphsOf(documentXml: string, headingStyleIds: ReadonlySet<string>): string[] {
    const reading = startDocxReading(headingStyleIds)
    let skippedDepth = 0

    for (const token of documentXml.matchAll(TOKEN)) {
        const [, closing, name, attributes = '', selfClosing, content] = token

        if (content !== undefined) {
            if (skippedDepth === 0) {
                addDocxContent(reading, content)
            }
            continue
        }

        if (name === undefined) {
            continue
        }

        if (SKIPPED_ELEMENTS.has(name)) {
            if (selfClosing === '') {
                skippedDepth += closing === '/' ? -1 : 1
            }
            continue
        }

        if (skippedDepth <= 0 && Object.hasOwn(DOCX_ELEMENTS, name)) {
            DOCX_ELEMENTS[name]?.(reading, { isClosing: closing === '/', isSelfClosing: selfClosing === '/', attributes })
        }
    }
    return reading.paragraphs
}
