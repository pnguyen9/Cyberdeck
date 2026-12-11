import type { ListPlace, ListValue } from '../format/storyFormat'
import { listPlaceSplitter } from '../format/lists'
import { valueNamedIn } from '../format/valueTags'
import type { CounterRegistry } from './counterRegistry'
import type { DecisionRegistry } from './decisionRegistry'
import type { ListRegistry } from './listRegistry'

/** How the import's text reads lists: their registry, and places and values as written. */
export interface ListReading {
    lists: ListRegistry
    /** `Board 3` into the list and the place, or null when the words name no list. */
    splitPlace: (written: string) => { list: string; place: string } | null
    /** A place of a list as written: a number, or a counter's name. */
    listPlace: (written: string) => ListPlace
    /** A value as written: itself, or in braces what a place, a decision or a counter holds. */
    listValue: (written: string) => ListValue
}

export function listReadingOf(lists: ListRegistry, decisions: DecisionRegistry, counters: CounterRegistry): ListReading {
    const splitPlace = listPlaceSplitter(lists.names())
    const listPlace = (written: string): ListPlace =>
        /^\d+$/.test(written.trim())
            ? { type: 'number', number: Number(written.trim()) }
            : { type: 'counter', counterId: counters.find(written).id }
    const listValue = (written: string): ListValue => {
        const braced = valueNamedIn(written)

        if (braced === null) {
            return { type: 'text', text: written.trim() }
        }
        const placed = splitPlace(braced)

        if (placed !== null) {
            return { type: 'item', listId: lists.find(placed.list).id, place: listPlace(placed.place) }
        }
        const decision = decisions.get(braced)

        return decision !== undefined ? { type: 'decision', decisionId: decision.id } : { type: 'counter', counterId: counters.find(braced).id }
    }

    return { lists, splitPlace, listPlace, listValue }
}
