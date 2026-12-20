import { valueNamedIn } from '../format/valueTags'
import { normalizeName } from '../format/names'
import { CODE_VALUE_NAMES } from '../format/codes'
import type { Condition, ImportProblem, NameAndValue } from './importTypes'
import { decimalsOf, decimalsWritten, readAmount, readCounterValue, readRandom } from './readControl'

/**
 * The names an import may refer to, once its declarations and the project's are gathered, and the
 * problems found so far. Every name is normalised.
 */
export interface ReferenceContext {
    /** Each decision and its values: declared, or made by choices. */
    readonly decisionValues: ReadonlyMap<string, ReadonlySet<string>>
    readonly counters: ReadonlySet<string>
    /** Whether a name is a foe card's counter, `HP of Rat A` or `HP of {Aim}`, which no set lists. */
    readonly isFoeCounter: (name: string) => boolean
    /** The decisions that may hold a card picked on the cards, `[choice: Aim on foes]`. */
    readonly cardDecisions: ReadonlySet<string>
    readonly memories: ReadonlySet<string>
    readonly endings: ReadonlySet<string>
    /** The decimals each counter keeps. */
    readonly decimalsByCounter: ReadonlyMap<string, number>
    readonly isList: (name: string) => boolean
    /** A place written after a list's name, as in `Board Cell`; null for a name that is no list's place. */
    readonly placeOf: (name: string) => { list: string; place: string } | null
    readonly problems: ImportProblem[]
}

/** An error about a name, with what it might have been when there is a guess. */
export function referenceProblem(code: ImportProblem['code'], line: number, subject: string, suggestion?: string): ImportProblem {
    return { severity: 'error', code, line, subject, ...(suggestion === undefined ? {} : { suggestion }) }
}

/** An error about a value given to a decision or a counter: the subject joins the two, and the problem keeps them apart too. */
export function nameAndValueProblem(code: ImportProblem['code'], line: number, nameAndValue: NameAndValue, suggestion?: string): ImportProblem {
    return { ...referenceProblem(code, line, `${nameAndValue.name}: ${nameAndValue.value}`, suggestion), nameAndValue }
}

export function report(context: ReferenceContext, code: ImportProblem['code'], line: number, subject: string, suggestion?: string): void {
    context.problems.push(referenceProblem(code, line, subject, suggestion))
}

export function isCounter(context: ReferenceContext, name: string): boolean {
    return context.counters.has(normalizeName(name)) || context.isFoeCounter(name)
}

export function isDecision(context: ReferenceContext, name: string): boolean {
    return context.decisionValues.has(normalizeName(name))
}

/** A value of a decision: the decision must exist, and have that value. */
export function checkValue(context: ReferenceContext, decision: string, value: string, line: number): void {
    const values = context.decisionValues.get(normalizeName(decision))

    if (values === undefined) {
        // `Vault door is right` names no decision: most likely a code whose `[ask code]` is missing or misspelled.
        report(context, CODE_VALUE_NAMES.includes(normalizeName(value)) ? 'codeNeverAsked' : 'unknownDecision', line, decision)
    } else if (!values.has(normalizeName(value))) {
        context.problems.push(nameAndValueProblem('unknownDecisionValue', line, { name: decision, value }))
    }
}

/** A place must be a number from 1, or a counter. `size` is allowed only where a number is read. */
export function checkPlace(context: ReferenceContext, place: string, line: number, sizeAllowed = false): void {
    const isCounterOrSize = isCounter(context, place) || (sizeAllowed && normalizeName(place) === 'size')

    if (/^\d+$/.test(place.trim()) ? Number(place) < 1 : !isCounterOrSize) {
        report(context, 'unknownCounter', line, place)
    }
}

/** A value given or tested: written as such, or in braces a place, a decision or a counter. */
export function checkListValue(context: ReferenceContext, written: string, line: number): void {
    const braced = valueNamedIn(written)

    if (braced === null) {
        return
    }
    const placed = context.placeOf(braced)

    if (placed !== null) {
        checkPlace(context, placed.place, line)
    } else if (!isDecision(context, braced) && !isCounter(context, braced)) {
        report(context, 'unknownValue', line, braced)
    }
}

export function checkList(context: ReferenceContext, name: string, line: number): void {
    if (!context.isList(name)) {
        report(context, 'unknownList', line, name)
    }
}

/** A counter that must exist. */
export function checkCounter(context: ReferenceContext, name: string, line: number): void {
    if (!isCounter(context, name)) {
        report(context, 'unknownCounter', line, name)
    }
}

/** A number with more decimals than its counter keeps: `0.5` for a counter of whole numbers. */
export function checkPrecision(context: ReferenceContext, name: string, decimals: number, written: string, line: number): void {
    const kept = context.decimalsByCounter.get(normalizeName(name)) ?? 0

    if (decimals > kept) {
        context.problems.push(nameAndValueProblem('counterTooPrecise', line, { name, value: written }, String(kept)))
    }
}

/** A counter takes a number where a decision takes one of its values; `mayDraw` where `random 1 6` may be written. */
export function checkCounterValue(context: ReferenceContext, name: string, value: string, line: number, mayDraw = false): void {
    // Another counter's value, `{Points}`: it must be a counter.
    const other = readCounterValue(value)
    const otherPlace = other === null ? null : context.placeOf(other.counter)

    if (otherPlace !== null) {
        checkPlace(context, otherPlace.place, line)
        return
    }

    if (other !== null) {
        checkCounter(context, other.counter, line)
        return
    }
    const draw = mayDraw ? readRandom(value) : null

    if (readAmount(value) === null && draw === null) {
        context.problems.push(nameAndValueProblem('counterNeedsNumber', line, { name, value }))
    } else {
        checkPrecision(
            context,
            name,
            draw === null ? decimalsWritten(value) : Math.max(decimalsOf(draw.minimum), decimalsOf(draw.maximum)),
            value,
            line,
        )
    }
}

type ConditionPart = Extract<Condition, { type: 'is' | 'compare' | 'remembered' | 'endingSeen' }>

/** Every name a condition tests: decisions, counters, list places, memories and endings. */
export function checkCondition(context: ReferenceContext, condition: Condition | null | undefined, line: number): void {
    for (const part of partsOf(condition ?? null)) {
        const placed = part.type === 'is' ? context.placeOf(part.decision) : part.type === 'compare' ? context.placeOf(part.counter) : null

        if (placed === null) {
            checkPart(context, part, line)
        } else {
            checkListPart(context, part, placed.place, line)
        }
    }
}

/** A place of a list tested, `Board Cell is {Animal}`, or its size, `Board size > {Cut}`. */
function checkListPart(context: ReferenceContext, part: ConditionPart, place: string, line: number): void {
    const isSize = normalizeName(place) === 'size'

    checkPlace(context, place, line, true)

    if (part.type === 'is' && !isSize) {
        checkListValue(context, part.value, line)
    }
    const sizedBy = part.type === 'compare' ? part.other : part.type === 'is' && isSize ? (valueNamedIn(part.value) ?? undefined) : undefined

    if (sizedBy !== undefined) {
        checkCounter(context, sizedBy, line)
    }
}

function checkPart(context: ReferenceContext, part: ConditionPart, line: number): void {
    switch (part.type) {
        case 'is':
            if (isCounter(context, part.decision)) {
                checkCounterValue(context, part.decision, part.value, line)
            } else {
                checkValue(context, part.decision, part.value, line)
            }
            return
        case 'compare':
            if (!isCounter(context, part.counter)) {
                report(context, 'unknownCounter', line, part.counter)
            } else if (part.other !== undefined) {
                checkCounter(context, part.other, line)
            } else {
                checkPrecision(context, part.counter, decimalsOf(part.amount), String(part.amount), line)
            }
            return
        case 'remembered':
            if (!context.memories.has(normalizeName(part.memory))) {
                report(context, 'unknownMemory', line, part.memory)
            }
            return
        case 'endingSeen':
            if (!context.endings.has(normalizeName(part.ending))) {
                report(context, 'unknownEnding', line, part.ending)
            }
    }
}

function partsOf(condition: Condition | null): ConditionPart[] {
    // `no foes are left` names nothing.
    if (condition === null || condition.type === 'invalid' || condition.type === 'noFoes') {
        return []
    }
    return 'conditions' in condition ? condition.conditions.flatMap(partsOf) : [condition]
}
