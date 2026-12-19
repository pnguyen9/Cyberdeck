import { CODE_VALUE_NAMES } from '../format/codes'
import type { DungeonDeclaration, StoryNode } from './importTypes'

/** A decision a node gives values to, with each value and the line offering it. */
export interface OfferedDecision {
    readonly decision: string
    readonly values: readonly { readonly value: string; readonly line: number }[]
}

/**
 * The decision a node makes, and the values it may take there: a choice offers its options' values, a
 * code `right` and `wrong`. Null for any other node.
 */
export function offeredDecision(node: StoryNode): OfferedDecision | null {
    switch (node.type) {
        case 'choice':
            return { decision: node.decision, values: node.options.map(option => ({ value: option.value, line: option.sourceLine })) }
        case 'askCode':
            return { decision: node.decision, values: CODE_VALUE_NAMES.map(value => ({ value, line: node.sourceLine })) }
        default:
            return null
    }
}

/** A dungeon makes the decision named like it: its ways out are the values it may take. */
export function dungeonDecision(dungeon: DungeonDeclaration): OfferedDecision {
    return {
        decision: dungeon.name,
        values: dungeon.marks.flatMap(mark => mark.wayOut === undefined ? [] : [{ value: mark.wayOut, line: mark.sourceLine }]),
    }
}

/** What the project already holds that offers values: its dungeons' names, and the values its scenes stop walks with. */
export interface KnownOffers {
    dungeons: readonly string[]
    stopValues: readonly string[]
}

const NO_KNOWN_OFFERS: KnownOffers = { dungeons: [], stopValues: [] }

/**
 * Every decision the nodes and the dungeons of an import make. A `[stop walking: Fled]` may end the walk of any dungeon:
 * its value is offered to every dungeon's decision, the import's and the project's, as the project's scenes offer theirs.
 */
export function offeredDecisions(
    nodes: readonly StoryNode[],
    dungeons: readonly DungeonDeclaration[] = [],
    known: KnownOffers = NO_KNOWN_OFFERS,
): OfferedDecision[] {
    const stops = [
        ...nodes.flatMap(node => node.type === 'stopWalking' ? [{ value: node.value, line: node.sourceLine }] : []),
        ...known.stopValues.map(value => ({ value, line: 0 })),
    ]
    const dungeonNames = stops.length === 0 ? [] : [...new Set([...dungeons.map(dungeon => dungeon.name), ...known.dungeons])]

    return [
        ...nodes.flatMap(node => offeredDecision(node) ?? []),
        ...dungeons.map(dungeonDecision),
        ...dungeonNames.map(decision => ({ decision, values: stops })),
    ]
}
