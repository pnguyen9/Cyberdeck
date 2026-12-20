import { normalizeName } from '../format/names'
import { valueNamedIn } from '../format/valueTags'
import type { StoryNode } from './importTypes'

/**
 * The decisions of an import that may hold a card picked on the cards, normalised: those chosen on a row of cards with no
 * option naming a card, `[choice: Aim on foes]`, and those set from one of them, `[set: First foe = {Aim}]`.
 */
export function cardDecisionsOf(nodes: readonly StoryNode[]): ReadonlySet<string> {
    const cardDecisions = new Set(nodes.flatMap(node =>
        node.type === 'choice' && node.onCards !== undefined && node.options.every(option => option.cancel === true)
            ? [normalizeName(node.decision)]
            : []))
    const copies = nodes.flatMap(node => {
        const copied = node.type === 'set' ? valueNamedIn(node.value) : null

        return node.type === 'set' && copied !== null ? [{ into: normalizeName(node.decision), from: normalizeName(copied) }] : []
    })
    let size = -1

    // A card passes along a chain of copies, whatever order they are written in.
    while (size !== cardDecisions.size) {
        size = cardDecisions.size
        copies.filter(copy => cardDecisions.has(copy.from)).forEach(copy => cardDecisions.add(copy.into))
    }
    return cardDecisions
}
