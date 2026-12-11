import { unitsFromSaved as unitsOf } from '../format/counterNumbers'
import type { Counter, StoredNode } from '../format/storyFormat'
import { valueNamedIn } from '../format/valueTags'
import type { SetNode } from '../importer/importTypes'
import { readCounterValue, readDraw, readRandom } from '../importer/readControl'
import type { ImportRegistries } from './importRegistries'
import { amountOf } from './storedAmounts'

/** `[set: …]`: a place of a list, a counter, or a decision, whichever the name before `=` is. */
export function storeSetNode(node: SetNode, id: string, registries: ImportRegistries): StoredNode {
    const { reading, counters } = registries
    // `[set: Board 3 = cat]`: a place of a list.
    const placed = reading.splitPlace(node.decision)

    if (placed !== null) {
        return {
            type: 'list',
            id,
            listId: reading.lists.find(placed.list).id,
            change: { type: 'set', place: reading.listPlace(placed.place), value: reading.listValue(node.value) },
        }
    }
    const counter = counters.get(node.decision)

    return counter === undefined ? storeDecisionSet(node, id, registries) : storeCounterSet(node, id, counter, registries)
}

/** A counter set to a number, a random number, another counter's value or a list's item. */
function storeCounterSet(node: SetNode, id: string, counter: Counter, { reading, counters }: ImportRegistries): StoredNode {
    const copied = readCounterValue(node.value)
    const fromPlace = copied === null ? null : reading.splitPlace(copied.counter)

    if (fromPlace !== null) {
        return {
            type: 'count',
            id,
            counterId: counter.id,
            operation: 'set',
            amount: 0,
            fromItem: { listId: reading.lists.find(fromPlace.list).id, place: reading.listPlace(fromPlace.place) },
        }
    }

    if (copied !== null) {
        return {
            type: 'count',
            id,
            counterId: counter.id,
            operation: 'set',
            amount: 0,
            from: { counterId: counters.find(copied.counter).id, factor: copied.factor },
        }
    }
    const random = readRandom(node.value)

    return random === null
        ? { type: 'count', id, counterId: counter.id, operation: 'set', amount: unitsOf(amountOf(node.value), counter) }
        : {
            type: 'count',
            id,
            counterId: counter.id,
            operation: 'random',
            amount: unitsOf(random.minimum, counter),
            maximum: unitsOf(random.maximum, counter),
        }
}

/** A decision set to a value, to what another decision holds, or to a value drawn at random. */
function storeDecisionSet(node: SetNode, id: string, { decisions }: ImportRegistries): StoredNode {
    const decision = decisions.find(node.decision)
    const copied = valueNamedIn(node.value)

    if (copied !== null) {
        return { type: 'copy', id, decisionId: decision.id, fromDecisionId: decisions.find(copied).id }
    }
    const draw = readDraw(node.value)

    if (draw !== null) {
        return { type: 'draw', id, decisionId: decision.id, notInDecisionId: draw.notIn === null ? null : decisions.find(draw.notIn).id }
    }
    return { type: 'set', id, decisionId: decision.id, valueId: decisions.findValue(decision, node.value).id }
}
