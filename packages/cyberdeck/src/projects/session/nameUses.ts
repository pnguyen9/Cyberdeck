import { required, type IndexedName, type NameUse, type NameWarning, type ProjectDocument, type UseRole } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { shortListText } from '@cyberdeck/stage/listText'
import { messagesIn, type Messages } from '../../i18n/messages'

/** What a place does with a name, grouped as the Index lists them. */
export type UseGroup = keyof Messages['index']['useWord']

/** How the uses of a name read in a list: `declared · given Accept, Refuse · tested Accept`. */
const USE_GROUPS: Readonly<Record<UseRole, UseGroup>> = {
    declared: 'declared',
    chosen: 'given',
    set: 'given',
    unset: 'emptied',
    changed: 'changed',
    tested: 'tested',
    shown: 'shown',
    remembered: 'remembered',
    forgotten: 'forgotten',
    reached: 'reached',
    used: 'used',
    played: 'played',
    walked: 'walked',
}
/** In the order a story does it: declared, given, changed, emptied, tested, shown. */
const GROUP_ORDER: readonly UseGroup[] = [
    'declared',
    'given',
    'changed',
    'emptied',
    'tested',
    'shown',
    'remembered',
    'forgotten',
    'reached',
    'used',
    'played',
    'walked',
]

/** A name's places by what they do, in that order. */
export function usesByGroup(name: IndexedName): { group: UseGroup; uses: NameUse[] }[] {
    return GROUP_ORDER
        .map(group => ({ group, uses: name.uses.filter(entry => USE_GROUPS[entry.role] === group) }))
        .filter(entry => entry.uses.length > 0)
}

/** The uses grouped by what they do, each with the values concerned, in a fixed order. */
export function summariseUses(name: IndexedName, uses: readonly NameUse[], project: ProjectDocument, locale: Locale): string {
    const text = messagesIn(locale).index
    const values = name.kind === 'decision' ? project.decisions.find(decision => decision.id === name.id)?.values ?? [] : []
    const groups = new Map<UseGroup, Set<string>>()

    for (const entry of uses) {
        const group = USE_GROUPS[entry.role]
        const groupValues = groups.get(group) ?? new Set<string>()
        const value = entry.valueId === undefined ? undefined : values.find(candidate => candidate.id === entry.valueId)?.name

        if (value !== undefined) {
            groupValues.add(value)
        }
        groups.set(group, groupValues)
    }
    return GROUP_ORDER.flatMap(group => {
        const valuesOfGroup = groups.get(group)

        if (valuesOfGroup === undefined) {
            return []
        }
        const word = text.useWord[group]({ kind: name.kind })
        const groupValues = [...valuesOfGroup]

        return [groupValues.length === 0 ? word : text.useWithValues({ use: word, values: shortListText(groupValues, locale) })]
    }).join(' · ')
}

/**
 * What a use is, in the Index's list of places: `given Accept by a choice`, `tested Key`, and for a use a
 * dungeon's mark makes at a walk, `played by mark R`.
 */
export function describeUse(entry: NameUse, project: ProjectDocument, name: IndexedName, locale: Locale): string {
    const described = describePlainUse(entry, project, name, locale)

    return entry.mark === undefined ? described : messagesIn(locale).index.byMark({ use: described, letter: entry.mark })
}

function describePlainUse(entry: NameUse, project: ProjectDocument, name: IndexedName, locale: Locale): string {
    const text = messagesIn(locale).index
    const decisionId = name.kind === 'decision' ? name.id : null
    const value = entry.valueId === undefined || decisionId === null
        ? null
        : project.decisions.find(decision => decision.id === decisionId)?.values.find(candidate => candidate.id === entry.valueId)?.name ?? null
    const word = text.useWord[USE_GROUPS[entry.role]]({ kind: name.kind })
    const withValue = value === null ? word : text.useWithValues({ use: word, values: value })

    switch (entry.role) {
        case 'chosen':
            return text.byChoice({ given: withValue })
        case 'set':
            return entry.mark === undefined ? text.bySet({ given: withValue }) : withValue
        case 'unset':
            return value === null ? word : text.takenAway({ value })
        case 'tested':
            return entry.nodeId === null ? text.byChapter({ tested: withValue }) : withValue
        default:
            return word
    }
}

/** What looks forgotten about a name, why it matters and what to do, in the author's language. */
export function warningMessage(warning: NameWarning, locale: Locale): string {
    const text = messagesIn(locale).index.warning
    const kind = warning.name.kind

    switch (warning.code) {
        case 'declaredNeverUsed':
            return text.declaredNeverUsed({ kind })
        case 'testedNeverGiven':
            return text.testedNeverGiven({ kind })
        case 'givenNeverTested':
            return text.givenNeverTested({ kind })
        case 'valueTestedNeverGiven':
            return text.valueTestedNeverGiven({ valueName: required(warning.valueName, 'value name') })
        case 'valueGivenNeverTested':
            return text.valueGivenNeverTested({ valueName: required(warning.valueName, 'value name') })
        default:
            return text[warning.code]
    }
}
