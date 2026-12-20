import type {
    StoredCopy,
    StoredCount,
    StoredDraw,
    StoredListChange,
    StoredNode,
    StoredSet,
    StoredTake,
    StoredUnset,
} from '../format/storyFormat'
import { normalizeName } from '../format/names'
import { unitsFromText } from '../format/counterNumbers'
import { required } from '../shared/required'
import { drawFrom } from './chance'
import { isCardValueId } from '../format/foeCounters'
import type { PlaythroughHeld, PlaythroughValues } from './playthroughValues'

/** A node that changes only what the playthrough holds: a decision, a counter or a list. */
export type ValueNode = StoredSet | StoredUnset | StoredCount | StoredDraw | StoredCopy | StoredListChange | StoredTake

const VALUE_NODE_TYPES: ReadonlySet<StoredNode['type']> = new Set(['set', 'unset', 'count', 'draw', 'copy', 'list', 'take'])

export function isValueNode(node: StoredNode): node is ValueNode {
    return VALUE_NODE_TYPES.has(node.type)
}

/** What the playthrough holds once the node has played. */
export function playValueNode<Held extends PlaythroughHeld>(values: PlaythroughValues, held: Held, node: ValueNode): Held {
    switch (node.type) {
        case 'set':
            return values.decide(held, node.decisionId, node.valueId)
        case 'unset':
            return values.undecide(held, node.decisionId, node.valueId)
        case 'list':
            return values.changeList(held, node)
        case 'take':
            return take(values, held, node)
        case 'copy':
            return copy(values, held, node)
        case 'draw':
            return draw(values, held, node)
        case 'count':
            return count(values, held, node)
    }
}

/** What the playthrough holds once the value nodes among `nodes` have played, in order. */
export function playValueNodes<Held extends PlaythroughHeld>(values: PlaythroughValues, held: Held, nodes: readonly StoredNode[]): Held {
    return nodes.filter(isValueNode).reduce((played, node) => playValueNode(values, played, node), held)
}

/** The first or last value taken out of the list, given to a counter or a decision. Nothing happens to an empty list. */
function take<Held extends PlaythroughHeld>(values: PlaythroughValues, held: Held, node: StoredTake): Held {
    const items = values.listOf(held, node.listId)

    if (items.length === 0) {
        return held
    }

    const taken = node.end === 'first' ? required(items[0]) : required(items.at(-1))
    const left = values.setList(held, node.listId, node.end === 'first' ? items.slice(1) : items.slice(0, -1))

    return values.giveTaken(left, node.into, taken)
}

/**
 * The decision holding the value of the same name as the one another decision holds, when it has one; or the card the
 * other holds, picked on the cards, `[set: First foe = {Aim}]`.
 */
function copy<Held extends PlaythroughHeld>(values: PlaythroughValues, held: Held, node: StoredCopy): Held {
    const heldId = values.heldValues(held, node.fromDecisionId)[0]

    if (heldId !== undefined && isCardValueId(heldId)) {
        return values.decide(held, node.decisionId, heldId)
    }
    const name = values.valueName(node.fromDecisionId, heldId)
    const value = name === undefined ? undefined : values.valueNamed(node.decisionId, name)

    return value === undefined ? held : values.decide(held, node.decisionId, value.id)
}

/** The decision holding a value drawn from the seed, among those whose name another decision does not hold. */
function draw<Held extends PlaythroughHeld>(values: PlaythroughValues, held: Held, node: StoredDraw): Held {
    const notInDecisionId = node.notInDecisionId
    const leftOut = notInDecisionId === null
        ? new Set<string>()
        : new Set(values.heldValues(held, notInDecisionId).map(valueId => normalizeName(values.valueName(notInDecisionId, valueId) ?? '')))
    const candidates = values.valuesOf(node.decisionId).filter(value => !leftOut.has(normalizeName(value.name)))

    if (candidates.length === 0) {
        return held
    }

    const drawn = drawFrom(held.seed)
    const drawnValue = required(candidates[Math.floor(drawn.fraction * candidates.length)])

    return values.decide({ ...held, seed: drawn.seed }, node.decisionId, drawnValue.id)
}

/** The counter set to an amount, added to, or given a number drawn between two. */
function count<Held extends PlaythroughHeld>(values: PlaythroughValues, held: Held, node: StoredCount): Held {
    if (node.operation === 'random') {
        const drawn = drawFrom(held.seed)
        const units = node.amount + Math.floor(drawn.fraction * ((node.maximum ?? node.amount) - node.amount + 1))

        return values.withCount({ ...held, seed: drawn.seed }, node.counterId, units)
    }

    const amount = countAmount(values, held, node)

    return values.withCount(held, node.counterId, node.operation === 'add' ? values.countOf(held, node.counterId) + amount : amount)
}

/**
 * The amount a count node gives: written, read from a list's place, or another counter's value,
 * `{Bet} * 2.5`, in this counter's units, rounded.
 */
function countAmount(values: PlaythroughValues, held: PlaythroughHeld, node: StoredCount): number {
    if (node.fromItem !== undefined) {
        return unitsFromText(values.itemAt(held, node.fromItem.listId, node.fromItem.place), values.counterOf(node.counterId)) ?? 0
    }

    return node.from === undefined
        ? node.amount
        : Math.round(values.inUnitsOf(values.countOf(held, node.from.counterId), node.from.counterId, node.counterId) * node.from.factor)
}
