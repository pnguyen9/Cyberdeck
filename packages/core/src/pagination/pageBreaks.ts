import { splitClauses, splitSentences } from './splitText'
import { wholeTextRange } from './textRange'
import { chunkRanges } from './wrapLines'

/** A place a new page may start, and how well a page reads that ends just before it: higher is better. */
export interface PageBreak {
    index: number
    rank: number
}

/** How strongly the text pauses at a break, from the weakest. */
const PAUSE = { word: 0, comma: 1, clause: 2, sentence: 3 } as const

/** A break inside a quotation ranks just below the same pause outside one, so that `« … »` stays on one page where it can. */
function rankOf(pause: number, isInQuotation: boolean): number {
    return pause * 2 + (isInQuotation ? 0 : 1)
}

/** A sentence's end outside any quotation: the rank a page ending there takes. */
export const SENTENCE_END_RANK = rankOf(PAUSE.sentence, false)

const OPENING_QUOTES = new Set(['«', '“'])
const CLOSING_QUOTES = new Set(['»', '”'])

/** For each index of the text, whether it lies inside a quotation: `« … »`, `“ … ”` or `" … "`. */
function quotationDepths(text: string): number[] {
    const depths: number[] = []
    let depth = 0
    let isInStraightQuotes = false

    for (const character of text) {
        depths.push(depth + (isInStraightQuotes ? 1 : 0))

        if (OPENING_QUOTES.has(character)) {
            depth++
        } else if (CLOSING_QUOTES.has(character)) {
            depth = Math.max(depth - 1, 0)
        } else if (character === '"') {
            isInStraightQuotes = !isInStraightQuotes
        }

        // A character outside the Basic Multilingual Plane takes two indexes.
        if (character.length > 1) {
            depths.push(depth + (isInStraightQuotes ? 1 : 0))
        }
    }
    return depths
}

/** The pause before each clause of each sentence: a comma, or a stronger mark (`;` `:` a dash). */
function clausePauses(text: string, sentenceStart: number, sentenceEnd: number): Map<number, number> {
    const pauses = new Map<number, number>()
    const clauses = splitClauses(text, { start: sentenceStart, end: sentenceEnd })

    for (const clause of clauses.slice(1)) {
        const mark = text.slice(sentenceStart, clause.start).trimEnd().at(-1)

        pauses.set(clause.start, mark === ',' ? PAUSE.comma : PAUSE.clause)
    }
    return pauses
}

/**
 * Every place a page may break, in order: between the words a line may break between, each ranked by the
 * pause there, a sentence's end above a `;` `:` or dash, above a comma, above a mere space; and lower inside
 * a quotation. The start and the end of the text are not breaks.
 */
export function pageBreaks(text: string, locale: string): PageBreak[] {
    const pauses = new Map<number, number>()

    for (const sentence of splitSentences(text, locale)) {
        pauses.set(sentence.start, PAUSE.sentence)

        for (const [index, pause] of clausePauses(text, sentence.start, sentence.end)) {
            pauses.set(index, pause)
        }
    }
    const depths = quotationDepths(text)

    return chunkRanges(text, wholeTextRange(text), locale).slice(1).map(chunk => ({
        index: chunk.start,
        rank: rankOf(pauses.get(chunk.start) ?? PAUSE.word, (depths[chunk.start] ?? 0) > 0),
    }))
}
