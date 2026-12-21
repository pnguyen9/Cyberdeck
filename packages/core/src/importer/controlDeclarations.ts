import { readListItems } from '../format/lists'
import { normalizeName } from '../format/names'
import { FOE_SIZES } from '../format/storyFormat'
import { readGenderMark } from '../format/grammaticalGender'
import { required } from '../shared/required'
import { subjectOf, type ControlContext, type ControlHandler, type WrittenControl } from './controlContext'
import type { FoeStatsDeclaration } from './importTypes'
import {
    asInTags,
    asWrittenWords,
    declarationKind,
    decimalsWritten,
    readAmount,
    readAssignment,
    readCounterDeclaration,
    readDecisionDeclaration,
    readShownAs,
    readWrittenDecisionValues,
    SHOWN_DIRECTIVES,
} from './readControl'

function declareDecision(written: WrittenControl, context: ControlContext) {
    const { directive, text, line } = written
    const declaration = readDecisionDeclaration(directive.written ?? text)
    const { multiple, lasting } = required(declarationKind(directive.name))

    if (declaration === null) {
        context.addProblem('error', 'invalidDecision', line, text)
        return
    }
    const { shownAs, gender, misspelt, ...rest } = declaration

    context.result.decisions.push({
        sourceLine: line,
        ...rest,
        ...(Object.keys(shownAs).length === 0 ? {} : { shownAs }),
        ...(Object.keys(gender).length === 0 ? {} : { gender }),
        multiple,
        lasting,
    })
    reportCommasInValues(written, context)
    misspelt.forEach(word => { reportMisspeltGender(word, line, context) })
    context.addNode({ type: 'definition', sourceLine: line, kind: 'decision', name: declaration.name })
}

/**
 * `[decision: Name = The Lost Property, Again]`: tags read commas as spaces, so the value is
 * `The Lost Property Again`. This is reported once per value. A value of commas alone is no value
 * at all.
 */
function reportCommasInValues({ directive, line }: WrittenControl, context: ControlContext) {
    const values = readWrittenDecisionValues(directive.written ?? '')?.values.map(value => value.name) ?? []

    for (const value of values.filter(name => name.includes(','))) {
        const suggestion = asInTags(value)

        if (suggestion !== '') {
            context.result.problems.push({ severity: 'warning', code: 'commaInValue', line, subject: value, suggestion })
        }
    }
}

/** `(féminin)` ending a value's or a character's words: a gender mark misspelt, read as words. */
function reportMisspeltGender(word: string, line: number, context: ControlContext) {
    context.result.problems.push({ severity: 'warning', code: 'misspeltGender', line, subject: word })
}

function declareCounter({ directive, text, line }: WrittenControl, context: ControlContext) {
    const declaration = readCounterDeclaration(text)

    if (declaration === null) {
        context.addProblem('error', 'invalidCounter', line, text)
        return
    }
    context.result.counters.push({ sourceLine: line, ...declaration, lasting: required(declarationKind(directive.name)).lasting })
    context.addNode({ type: 'definition', sourceLine: line, kind: 'counter', name: declaration.name })
}

/** `[list: Board = 16 × none]`, `[list: Hand = cat | dog]`, `[list: Queue]`. */
function declareList({ text, line }: WrittenControl, context: ControlContext) {
    const assignment = text.includes('=') ? readAssignment(text) : { name: text.trim(), value: '' }
    const items = assignment === null ? null : readListItems(assignment.value)

    if (assignment === null || assignment.name === '' || items === null) {
        context.addProblem('error', 'invalidList', line, subjectOf(text))
        return
    }
    context.result.lists = [...context.result.lists ?? [], { sourceLine: line, name: assignment.name, items }]
}

/**
 * A character showing another's pictures, `[character: card1 = card]`, or the name players read for one in the text's
 * language, `[character: Moth as Teigne]`, perhaps with its grammatical gender there, `[character: Moth as Teigne
 * (feminine)]`, or its gender alone, `[character: Bryn (feminine)]`.
 */
function declareCharacter({ directive, text, line }: WrittenControl, context: ControlContext) {
    const assignment = readAssignment(text)
    const named = assignment === null ? readShownAs(asWrittenWords(directive.written ?? text)) : null
    const marked = named === null ? null : readGenderMark(named.shownAs ?? named.name)
    const name = named === null || marked === null ? '' : asInTags(named.shownAs === undefined ? marked.words : named.name)

    if (marked !== null && marked.misspelt !== undefined) {
        reportMisspeltGender(marked.misspelt, line, context)
    }

    if (name !== '' && marked !== null && (named?.shownAs !== undefined || marked.gender !== undefined || marked.misspelt !== undefined)) {
        const words = named?.shownAs === undefined ? {} : { shownAs: marked.words }
        const gender = marked.gender === undefined ? {} : { gender: marked.gender }

        if (marked.misspelt === undefined || named?.shownAs !== undefined) {
            context.result.characterNames = [...(context.result.characterNames ?? []), { sourceLine: line, name, ...words, ...gender }]
        }
        return
    }

    if (assignment === null || normalizeName(assignment.name) === normalizeName(assignment.value)) {
        context.addProblem('error', 'invalidSharedPictures', line, subjectOf(text))
        return
    }
    context.result.sharedPictures = [
        ...(context.result.sharedPictures ?? []),
        { sourceLine: line, name: assignment.name, from: assignment.value },
    ]
}

/**
 * Names are listed with commas, `[shown: Bag, Trust]`, which no name in a tag holds. Each may give the words players
 * read for it in the text's language: `[shown: Trust as Confiance]`.
 */
function declareShown({ directive, text, line }: WrittenControl, context: ControlContext) {
    const read = (directive.written ?? text)
        .split(',')
        .map(name => readShownAs(asWrittenWords(name)))
        .filter(name => name.name !== '')
    const shownAs = Object.fromEntries(read.flatMap(name => name.shownAs === undefined ? [] : [[name.name, name.shownAs]]))

    if (read.length > 0) {
        context.result.shown.push({
            sourceLine: line,
            names: read.map(name => name.name),
            ...(Object.keys(shownAs).length === 0 ? {} : { shownAs }),
            when: required(SHOWN_DIRECTIVES[directive.name]),
        })
    }
}

/** `drawn twice as large`, `drawn 1.5 times as large`, the last phrase of a `[stats]`: the size, or null for another phrase. */
function readFoeSize(phrase: string): number | null {
    const size = /^drawn\s+(twice|\d+(?:\.\d+)?\s+times)\s+as\s+large$/i.exec(phrase.trim())?.[1]

    return size === undefined ? null : size.toLowerCase() === 'twice' ? 2 : Number.parseFloat(size)
}

/**
 * `[stats: Rat has HP 12, Speed 4]`: each stat a name and a number, written as a counter's, `Speed 1.50` counting in
 * hundredths, and last, perhaps, how large its sprites are drawn, `drawn twice as large` (`FOE_SIZES`). Null for
 * anything else, a stat named twice or a size out of bounds.
 */
export function readFoeStats(written: string): Omit<FoeStatsDeclaration, 'sourceLine'> | null {
    const sentence = /^(.*\S)\s+has\s+(\S.*)$/i.exec(written.trim().replace(/\s+/g, ' '))
    const parts = (sentence?.[2] ?? '').split(',')
    const size = readFoeSize(parts.at(-1) ?? '')
    const stats = (size === null ? parts : parts.slice(0, -1)).map(part => {
        const stat = /^(.*\S)\s+(-?\d+(?:\.\d+)?)$/.exec(part.trim())
        const initial = stat === null ? null : readAmount(stat[2] ?? '')

        return stat === null || initial === null ? null : { name: stat[1] ?? '', initial, decimals: decimalsWritten(stat[2] ?? '') }
    })
    const names = new Set(stats.map(stat => normalizeName(stat?.name ?? '')))
    const isSizeOutOfBounds = size !== null && (size < FOE_SIZES.least || size > FOE_SIZES.most)

    return sentence === null || stats.some(stat => stat === null) || names.size < stats.length || isSizeOutOfBounds
        ? null
        : { character: sentence[1] ?? '', stats: stats.filter(stat => stat !== null), ...(size === null || size === 1 ? {} : { size }) }
}

function declareStats({ directive, text, line }: WrittenControl, context: ControlContext) {
    const declaration = readFoeStats(directive.written ?? text)

    if (declaration === null) {
        context.addProblem('error', 'invalidStats', line, subjectOf(directive.written ?? text))
        return
    }
    context.result.foeStats = [...context.result.foeStats ?? [], { sourceLine: line, ...declaration }]
}

/** Directives declaring what the story holds: decisions, counters, lists, characters sharing pictures or named in a language, what is shown. */
export const DECLARATION_HANDLERS: Readonly<Record<string, ControlHandler>> = {
    decision: declareDecision,
    'decision multi': declareDecision,
    'decision lasting': declareDecision,
    'decision multi lasting': declareDecision,
    counter: declareCounter,
    'counter lasting': declareCounter,
    list: declareList,
    stats: declareStats,
    character: declareCharacter,
    ...Object.fromEntries(Object.keys(SHOWN_DIRECTIVES).map(name => [name, declareShown])),
}
