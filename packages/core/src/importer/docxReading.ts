/** Where the reading of a Word document's body stands, element after element. */
export interface DocxReading {
    readonly headingStyleIds: ReadonlySet<string>
    readonly paragraphs: string[]
    /** The paragraph under way, null between paragraphs. */
    text: string | null
    styleId: string | null
    isListItem: boolean
    isInText: boolean
    isInRun: boolean
    isRunItalic: boolean
    /** Whether the text written so far ends in italics, as its markers say. */
    isWrittenItalic: boolean
}

/** An element's tag: `<w:t>`, `</w:t>` or `<w:tab/>`, with its attributes as written. */
export interface DocxTag {
    isClosing: boolean
    isSelfClosing: boolean
    attributes: string
}

type ElementHandler = (reading: DocxReading, tag: DocxTag) => void

export function startDocxReading(headingStyleIds: ReadonlySet<string>): DocxReading {
    return {
        headingStyleIds,
        paragraphs: [],
        text: null,
        styleId: null,
        isListItem: false,
        isInText: false,
        isInRun: false,
        isRunItalic: false,
        isWrittenItalic: false,
    }
}

const ITALIC_MARKER = '[style: italic]'
const PLAIN_MARKER = '[style: none]'

/** Adds text the writer typed, as the XML escapes it, opening or closing italics where the run's formatting changes. */
export function addDocxContent(reading: DocxReading, content: string) {
    if (!reading.isInText || reading.text === null) {
        return
    }

    if (reading.isRunItalic !== reading.isWrittenItalic && !isInsideTag(reading.text)) {
        reading.text += reading.isRunItalic ? ITALIC_MARKER : PLAIN_MARKER
        reading.isWrittenItalic = reading.isRunItalic
    }
    reading.text += decodeEntities(content)
}

function endParagraph(reading: DocxReading, text: string) {
    const isHeading = reading.styleId !== null && reading.headingStyleIds.has(reading.styleId)
    const kept = isHeading || isWithoutProse(text) ? withoutStyleMarkers(text) : text

    reading.paragraphs.push(isHeading ? `# ${kept.trim()}` : reading.isListItem ? `• ${kept.trimStart()}` : kept)
}

const readParagraph: ElementHandler = (reading, tag) => {
    if (tag.isClosing) {
        if (reading.text !== null) {
            endParagraph(reading, reading.text)
        }
        reading.text = null
    } else if (tag.isSelfClosing) {
        reading.paragraphs.push('')
    } else {
        reading.text = ''
        reading.styleId = null
        reading.isListItem = false
        reading.isWrittenItalic = false
    }
}

const readRun: ElementHandler = (reading, tag) => {
    reading.isInRun = !tag.isClosing && !tag.isSelfClosing
    reading.isRunItalic = false
}

/** The paragraph mark has its own formatting, outside any run: only the runs' count. */
const readItalic: ElementHandler = (reading, tag) => {
    if (reading.isInRun) {
        reading.isRunItalic = !/w:val="(0|false|off)"/.test(tag.attributes)
    }
}

const readParagraphStyle: ElementHandler = (reading, tag) => {
    reading.styleId = /w:val="([^"]*)"/.exec(tag.attributes)?.[1] ?? null
}

const readNumbering: ElementHandler = reading => {
    reading.isListItem = true
}

const readText: ElementHandler = (reading, tag) => {
    reading.isInText = !tag.isClosing && !tag.isSelfClosing
}

const readTab: ElementHandler = (reading, tag) => {
    if (reading.text !== null && tag.isSelfClosing) {
        reading.text += '\t'
    }
}

/** An element standing for one character of the paragraph. */
function characterHandler(character: string): ElementHandler {
    return reading => {
        if (reading.text !== null) {
            reading.text += character
        }
    }
}

/** How each element of the body that matters to the text is read, by its name. */
export const DOCX_ELEMENTS: Readonly<Record<string, ElementHandler>> = {
    'w:p': readParagraph,
    'w:r': readRun,
    'w:i': readItalic,
    'w:pStyle': readParagraphStyle,
    'w:numPr': readNumbering,
    'w:t': readText,
    'w:tab': readTab,
    'w:br': characterHandler('\n'),
    'w:cr': characterHandler('\n'),
    'w:noBreakHyphen': characterHandler('‑'),
}

/** Whether a `[` is still open at the end of the text: a marker there would break the tag. */
function isInsideTag(text: string): boolean {
    return text.lastIndexOf('[') > text.lastIndexOf(']')
}

/** Options (`> …`) and lines of tags alone carry no styled prose. */
function isWithoutProse(text: string): boolean {
    return withoutStyleMarkers(text).trimStart().startsWith('>') || withoutStyleMarkers(text).replace(/\[[^\]]*\]/g, '').trim() === ''
}

function withoutStyleMarkers(text: string): string {
    return text.replaceAll(ITALIC_MARKER, '').replaceAll(PLAIN_MARKER, '')
}

function decodeEntities(text: string): string {
    return text.replace(/&(amp|lt|gt|quot|apos|#x[0-9a-fA-F]+|#\d+);/g, (_, entity: string) => {
        switch (entity) {
            case 'amp': return '&'
            case 'lt': return '<'
            case 'gt': return '>'
            case 'quot': return '"'
            case 'apos': return "'"
            default: return String.fromCodePoint(entity.startsWith('#x') ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1)))
        }
    })
}
