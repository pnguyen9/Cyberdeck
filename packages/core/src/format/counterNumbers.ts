import type { Counter } from './storyFormat'

/** The most decimals a counter may count with: hundredths of a cent would already be past what stories need. */
export const MAXIMUM_COUNTER_DECIMALS = 4

/**
 * A counter with decimals keeps whole numbers of its smallest unit, such as hundredths for `1000.00`.
 * That way, every sum and comparison is exact. The functions below turn its units into what people
 * read and write, and back.
 */

/** How many units make one. It is 100 for a counter that keeps hundredths, and 1 for whole numbers. */
export function scaleOf(counter: Pick<Counter, 'decimals'>): number {
    return 10 ** (counter.decimals ?? 0)
}

/**
 * The whole number a counter holds, with its decimals dropped. It serves where only a whole number
 * makes sense, such as a place in a list or the size of a grid.
 */
export function wholeAmount(units: number, counter: Pick<Counter, 'decimals'>): number {
    return Math.trunc(units / scaleOf(counter))
}

/** The number a counter's units make, its decimals kept: 2.4 for 240 hundredths. */
export function amountOf(units: number, counter: Pick<Counter, 'decimals'>): number {
    return units / scaleOf(counter)
}

/**
 * What a counter holds among a playthrough's counters, read by its id, in its units: its starting value until the
 * story changes it, and 0 for a counter the story does not have.
 */
function unitsIn(
    counters: readonly Counter[],
    held: Readonly<Record<string, number>>,
    counterId: string,
): { units: number; counter: Pick<Counter, 'decimals'> } {
    const counter = counters.find(candidate => candidate.id === counterId)

    if (counter === undefined) {
        return { units: 0, counter: {} }
    }
    return { units: Object.hasOwn(held, counterId) ? (held[counterId] ?? 0) : counter.initial, counter }
}

/** The whole number a counter holds among a playthrough's counters (`unitsIn`), its decimals dropped. */
export function wholeCountIn(counters: readonly Counter[], held: Readonly<Record<string, number>>, counterId: string): number {
    const { units, counter } = unitsIn(counters, held, counterId)

    return wholeAmount(units, counter)
}

/** The number a counter holds among a playthrough's counters (`unitsIn`), its decimals kept. */
export function amountIn(counters: readonly Counter[], held: Readonly<Record<string, number>>, counterId: string): number {
    const { units, counter } = unitsIn(counters, held, counterId)

    return amountOf(units, counter)
}

/**
 * A number written as text, with a point or a comma, turned into the counter's units. Null when the
 * text is no number.
 */
export function unitsFromText(text: string, counter: Pick<Counter, 'decimals'>): number | null {
    const amount = Number(text.replace(',', '.'))

    return Number.isFinite(amount) ? unitsFromSaved(amount, counter) : null
}

const numberFormats = new Map<string, Intl.NumberFormat>()

function numberFormat(locale: string, decimals: number): Intl.NumberFormat {
    const key = `${locale}|${String(decimals)}`
    const known = numberFormats.get(key)

    if (known !== undefined) {
        return known
    }
    const format = new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })

    numberFormats.set(key, format)
    return format
}

/**
 * The amount as a tag writes it, with a point and as many decimals as the counter keeps: `1000.50`,
 * `-0.25`, `3`.
 */
export function writtenAmount(units: number, counter: Pick<Counter, 'decimals'>): string {
    const decimals = counter.decimals ?? 0

    if (decimals === 0) {
        return String(units)
    }
    const whole = Math.trunc(Math.abs(units) / scaleOf(counter))
    const fraction = String(Math.abs(units) % scaleOf(counter)).padStart(decimals, '0')

    return `${units < 0 ? '-' : ''}${String(whole)}.${fraction}`
}

/**
 * The amount as players read it, in the language of the game. A counter with decimals is shown as
 * that language writes numbers, such as `1,000.50` or `1 000,50`. A counter of whole numbers is shown
 * as digits alone.
 */
export function shownAmount(units: number, counter: Pick<Counter, 'decimals'>, locale: string): string {
    const decimals = counter.decimals ?? 0

    if (decimals === 0) {
        return String(units)
    }

    try {
        return numberFormat(locale, decimals).format(units / scaleOf(counter))
    } catch {
        return writtenAmount(units, counter)
    }
}

/**
 * The amount as a save keeps it: a plain number that reads as the story writes it, such as 1000.5
 * for 100050 hundredths.
 */
export function savedAmount(units: number, counter: Pick<Counter, 'decimals'>): number {
    return units / scaleOf(counter)
}

/**
 * A plain number from a save or a declaration, turned into the counter's units and rounded to the
 * decimals the counter keeps.
 */
export function unitsFromSaved(amount: number, counter: Pick<Counter, 'decimals'>): number {
    return Math.round(amount * scaleOf(counter))
}

/**
 * Why a typed number is not taken: nothing was typed, it is not a number, it has more decimals than
 * the counter keeps, or it is out of bounds.
 */
export type TypedNumberProblem = 'empty' | 'notANumber' | 'tooPrecise' | 'belowMinimum' | 'aboveMaximum'

/**
 * Reads a number a player typed, in the counter's units. It accepts:
 * - digits;
 * - at most one decimal sign, a comma or a point whatever the language. No thousands separators are
 *   needed, so a single comma or point can only be the decimal sign;
 * - a sign in front.
 *
 * Spaces are ignored. Then it checks that the number keeps no more decimals than the counter and lies
 * within the bounds. The bounds are in the same units, and null means no bound.
 */
export function readTypedNumber(
    typed: string,
    counter: Pick<Counter, 'decimals'>,
    minimum: number | null,
    maximum: number | null,
): { units: number } | { problem: TypedNumberProblem } {
    const text = typed.replace(/[\s  ]/g, '').replace('−', '-')

    if (text === '') {
        return { problem: 'empty' }
    }
    const parts = /^([+-]?)(\d*)(?:[.,](\d*))?$/.exec(text)
    const wholeDigits = parts?.[2]

    if (parts === null || wholeDigits === undefined || (wholeDigits === '' && (parts[3] ?? '') === '') || wholeDigits.length > 12) {
        return { problem: 'notANumber' }
    }
    const decimals = counter.decimals ?? 0
    // Trailing zeros count too, since `1,000` for a counter of whole numbers was most likely meant as a
    // thousand.
    const fraction = parts[3] ?? ''

    if (fraction.length > decimals) {
        return { problem: 'tooPrecise' }
    }
    const magnitude = Number(wholeDigits === '' ? '0' : wholeDigits) * scaleOf(counter) + Number(fraction.padEnd(decimals, '0') || '0')
    const units = parts[1] === '-' ? -magnitude : magnitude

    if (minimum !== null && units < minimum) {
        return { problem: 'belowMinimum' }
    }

    if (maximum !== null && units > maximum) {
        return { problem: 'aboveMaximum' }
    }
    return { units: units === 0 ? 0 : units }
}
