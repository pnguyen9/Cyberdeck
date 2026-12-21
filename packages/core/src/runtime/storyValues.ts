import { shownAmount, wholeAmount } from '../format/counterNumbers'
import type { DecisionValue, ProjectDocument } from '../format/storyFormat'
import { wordsIn } from '../format/wordsByLanguage'
import type { ValueOf } from '../format/textValues'
import { normalizeName } from '../format/names'
import type { CounterState, DecisionState, ListState, NameState } from './playerSnapshot'
import { listsOf, listPlaceSplitter } from '../format/lists'
import { required } from '../shared/required'
import { cardCounterNamed, cardCounterOf, cardOfValue, cardValueNames, counterIdHeld } from '../format/foeCounters'
import { agreeingForm, sharedGender, type Gender } from '../format/grammaticalGender'

/** What a playthrough holds: the values of its decisions, its counters and the names given. */
export interface HeldValues {
    decisions: DecisionState
    counters: CounterState
    names: NameState
    lists?: ListState
}

/**
 * Reads what a playthrough holds as the text shows it, by name: the name the player gave (its
 * default, or its own name, until then), a counter's number, a decision's values joined by commas
 * (nothing until it holds one). An agreement, `{Aim: ébloui | éblouie}`, reads the form agreeing with the gender of the
 * decision's values, its first form for anything else. The project's names are looked up once, the values at each reading.
 */
export function valuesReader(project: ProjectDocument): (held: HeldValues) => ValueOf {
    const askedByName = new Map(project.askedNames.map(asked => [normalizeName(asked.name), asked]))
    const countersByName = new Map(project.counters.map(counter => [normalizeName(counter.name), counter]))
    const decisionsByName = new Map(project.decisions.map(decision => [normalizeName(decision.name), decision]))
    const lists = listsOf(project)
    const listsByName = new Map(lists.map(list => [normalizeName(list.name), list]))
    const splitPlace = listPlaceSplitter(lists.map(list => list.name))

    return held => (name, forms) => {
        const shown = shownValue(name, held)

        if (forms === undefined || shown === undefined) {
            return shown
        }
        const decision = decisionsByName.get(normalizeName(name))
        const valueIds = decision === undefined || !Object.hasOwn(held.decisions, decision.id) ? [] : held.decisions[decision.id] ?? []

        return agreeingForm(forms, decision === undefined ? undefined : sharedGender(valueIds.map(valueId => genderOfValue(project, decision.id, valueId))))
    }

    function shownValue(name: string, held: HeldValues): string | undefined {
        // `{Board 3}`, `{Board Cell}`, `{Board size}`: a place of a list, or how many values it holds.
        const placed = splitPlace(name)

        if (placed !== null) {
            const list = required(listsByName.get(normalizeName(placed.list)))
            const items = held.lists !== undefined && Object.hasOwn(held.lists, list.id) ? held.lists[list.id] ?? [] : list.initial

            if (normalizeName(placed.place) === 'size') {
                return String(items.length)
            }
            const counter = countersByName.get(normalizeName(placed.place))
            const number = /^\d+$/.test(placed.place)
                ? Number(placed.place)
                : counter === undefined
                    ? Number.NaN
                    : wholeAmount(Object.hasOwn(held.counters, counter.id) ? (held.counters[counter.id] ?? 0) : counter.initial, counter)

            return items[number - 1] ?? ''
        }
        const key = normalizeName(name)
        const asked = askedByName.get(key)

        if (asked !== undefined) {
            return (Object.hasOwn(held.names, asked.id) ? held.names[asked.id] : undefined) || asked.defaultName || asked.name
        }
        const counter = countersByName.get(key) ?? foeCounterNamed(project, name, held.decisions)

        if (counter !== undefined) {
            return shownAmount(
                Object.hasOwn(held.counters, counter.id) ? (held.counters[counter.id] ?? 0) : counter.initial,
                counter,
                project.locale,
            )
        }
        const decision = decisionsByName.get(key)

        if (decision === undefined) {
            return undefined
        }
        const valueIds = Object.hasOwn(held.decisions, decision.id) ? held.decisions[decision.id] ?? [] : []

        return valueIds
            .map(valueId => cardValueNames(project, valueId)?.shown ?? valueShown(decision.values.find(value => value.id === valueId), project))
            .join(', ')
    }
}

/**
 * A value's grammatical gender in the language played (`projectIn`): its own, else that of the character it names, a
 * foe's card included, `Moth A`.
 */
export function genderOfValue(project: ProjectDocument, decisionId: string, valueId: string): Gender | undefined {
    const value = project.decisions.find(decision => decision.id === decisionId)?.values.find(candidate => candidate.id === valueId)
    const characterId = cardOfValue(project, decisionId, valueId)?.characterId

    return wordsIn(value?.gender, project) ?? wordsIn(project.characters.find(character => character.id === characterId)?.gender, project)
}

/** A foe card's counter a name names, `HP of Rat A`, or `HP of {Aim}` for the card `Aim` holds now. */
function foeCounterNamed(project: ProjectDocument, name: string, decisions: DecisionState) {
    const counterId = cardCounterNamed(project, name)

    return counterId === undefined ? undefined : cardCounterOf(project, counterIdHeld(project, decisions, counterId))
}

/** What players read for a decision's value: its words in the language played (`projectIn`), else its name. Nothing for no value. */
export function valueShown(value: DecisionValue | undefined, project: ProjectDocument): string {
    return value === undefined ? '' : wordsIn(value.shownAs, project) ?? value.name
}
