import { describe, expect, it } from 'vitest'
import { addDocxContent, DOCX_ELEMENTS, startDocxReading, type DocxReading } from '../src/importer/docxReading'

const OPENING = { isClosing: false, isSelfClosing: false, attributes: '' }
const CLOSING = { isClosing: true, isSelfClosing: false, attributes: '' }
const EMPTY = { isClosing: false, isSelfClosing: true, attributes: '' }

function element(reading: DocxReading, name: string, tag = OPENING) {
    DOCX_ELEMENTS[name]?.(reading, tag)
}

/** A paragraph of runs, each written in italics or not. */
function paragraph(reading: DocxReading, runs: readonly (readonly [string, boolean])[]) {
    element(reading, 'w:p')

    for (const [content, isItalic] of runs) {
        element(reading, 'w:r')

        if (isItalic) {
            element(reading, 'w:i', EMPTY)
        }
        element(reading, 'w:t')
        addDocxContent(reading, content)
        element(reading, 'w:t', CLOSING)
        element(reading, 'w:r', CLOSING)
    }
    element(reading, 'w:p', CLOSING)
}

describe('DOCX_ELEMENTS', () => {
    it('writes italics between style markers in prose, never inside a tag', () => {
        const reading = startDocxReading(new Set())

        paragraph(reading, [['It was ', false], ['empty', true], ['.', false]])
        paragraph(reading, [['[bg: ', false], ['roof', true], [']', false]])
        expect(reading.paragraphs).toEqual(['It was [style: italic]empty[style: none].', '[bg: roof]'])
    })

    it('drops style markers from options and from lines of tags alone', () => {
        const reading = startDocxReading(new Set())

        paragraph(reading, [['> ', false], ['Run', true]])
        paragraph(reading, [['[wait] ', false], ['x', false]])
        expect(reading.paragraphs).toEqual(['> Run', '[wait] x'])
    })

    it('turns heading paragraphs into chapter headings and list items into bullets', () => {
        const reading = startDocxReading(new Set(['Title1']))

        element(reading, 'w:p')
        element(reading, 'w:pStyle', { ...EMPTY, attributes: ' w:val="Title1"' })
        element(reading, 'w:t')
        addDocxContent(reading, ' Rain ')
        element(reading, 'w:p', CLOSING)
        element(reading, 'w:p')
        element(reading, 'w:numPr')
        element(reading, 'w:t')
        addDocxContent(reading, '  Milk')
        element(reading, 'w:p', CLOSING)
        expect(reading.paragraphs).toEqual(['# Rain', '• Milk'])
    })

    it('counts italics turned off, and ignores those of the paragraph mark', () => {
        const reading = startDocxReading(new Set())

        element(reading, 'w:p')
        element(reading, 'w:i', EMPTY)
        element(reading, 'w:r')
        element(reading, 'w:i', { ...EMPTY, attributes: ' w:val="false"' })
        element(reading, 'w:t')
        addDocxContent(reading, 'plain')
        element(reading, 'w:p', CLOSING)
        expect(reading.paragraphs).toEqual(['plain'])
    })

    it('writes tabs, breaks and non-breaking hyphens, an empty paragraph as an empty line', () => {
        const reading = startDocxReading(new Set())

        element(reading, 'w:p')
        element(reading, 'w:t')
        addDocxContent(reading, 'a')
        element(reading, 'w:tab', EMPTY)
        element(reading, 'w:tab')
        element(reading, 'w:br', EMPTY)
        element(reading, 'w:cr', EMPTY)
        element(reading, 'w:noBreakHyphen', EMPTY)
        element(reading, 'w:p', CLOSING)
        element(reading, 'w:p', EMPTY)
        expect(reading.paragraphs).toEqual(['a\t\n\n‑', ''])
    })

    it('decodes the XML escapes of the text, and keeps text out of a paragraph or a text element out', () => {
        const reading = startDocxReading(new Set())

        addDocxContent(reading, 'outside')
        element(reading, 'w:p')
        addDocxContent(reading, 'not in w:t')
        element(reading, 'w:t')
        addDocxContent(reading, '&lt;&amp;&#x41;&#66;&quot;&apos;&gt;')
        element(reading, 'w:p', CLOSING)
        expect(reading.paragraphs).toEqual(['<&AB"\'>'])
    })
})
