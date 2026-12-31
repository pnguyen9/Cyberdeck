import { pageBreaks, SENTENCE_END_RANK, type PageBreak } from './pageBreaks'
import { textOfRange, wholeTextRange, type TextRange } from './textRange'
import { wrapLines, type MeasureText } from './wrapLines'
import { required } from '../shared/required'

/** The textbox a page must fit in. */
export interface PageLayout {
    lineWidth: number
    maxLines: number
    /** The width of a line said during a walk, whose box stands beside the movement buttons. `lineWidth` when absent. */
    walkLineWidth?: number
    measureText: MeasureText
}

/**
 * Cuts a paragraph into pages that each fit in the textbox.
 *
 * Each page takes as much text as fits, then ends at the best break among those that fit: the last
 * sentence end where there is one; otherwise, once the page is half full, the strongest pause (a `;`
 * `:` or dash, then a comma, outside a quotation before inside one); otherwise the last word that
 * fits. The pages cover the whole text, spaces included: callers trim them.
 */
export function paginate(text: string, layout: PageLayout, locale: string): TextRange[] {
    const fitsOnOnePage = (range: TextRange) =>
        wrapLines(textOfRange(text, range).trim(), layout.lineWidth, layout.measureText, locale).length <= layout.maxLines

    const wholeText = wholeTextRange(text)

    if (fitsOnOnePage(wholeText)) {
        return [wholeText]
    }

    const breaks = pageBreaks(text, locale)
    const isHalfFull = (range: TextRange) =>
        layout.measureText(textOfRange(text, range).trim()) * 2 >= layout.lineWidth * layout.maxLines
    const pages: TextRange[] = []
    let start = 0

    while (!fitsOnOnePage({ start, end: text.length })) {
        const following = breaks.filter(pageBreak => pageBreak.index > start)
        const fitting = takeWhile(following, pageBreak => fitsOnOnePage({ start, end: pageBreak.index }))
        const end = fitting.length === 0
            ? following[0]?.index
            : bestBreak(fitting, pageBreak => pageBreak.rank >= SENTENCE_END_RANK || isHalfFull({ start, end: pageBreak.index })).index

        if (end === undefined) {
            break
        }
        pages.push({ start, end })
        start = end
    }
    pages.push({ start, end: text.length })

    return pages
}

function takeWhile<Item>(items: readonly Item[], keeps: (item: Item) => boolean): Item[] {
    const firstLeft = items.findIndex(item => !keeps(item))

    return firstLeft === -1 ? [...items] : items.slice(0, firstLeft)
}

/** Among breaks in order, the highest ranked of those eligible, the last of equals; the last of all where none is eligible. */
function bestBreak(breaks: readonly PageBreak[], isEligible: (pageBreak: PageBreak) => boolean): PageBreak {
    const eligible = breaks.filter(isEligible)

    if (eligible.length === 0) {
        return required(breaks.at(-1), 'page break')
    }
    return eligible.reduce((best, candidate) => candidate.rank >= best.rank ? candidate : best)
}
