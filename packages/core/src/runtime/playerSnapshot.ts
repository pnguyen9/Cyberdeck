import type { StoredAsk, StoredAskCode, StoredAskNumber, StoredChoice, StoredGrid, StoredPage } from '../format/storyFormat'
import type { StageState } from './stageState'

export type PlayerStep =
    | { type: 'page'; page: StoredPage }
    /** The choice as offered: only the options whose condition holds. */
    | { type: 'choice'; choice: StoredChoice }
    /** The player is asked for a name. */
    | { type: 'ask'; ask: StoredAsk }
    /**
     * The player is asked for a number for a counter. The bounds are in that counter's units and are
     * worked out as it is asked: a bound naming another counter is what that counter holds then. A null
     * bound means none. The number proposed is kept within the bounds too.
     */
    | { type: 'askNumber'; ask: StoredAskNumber; minimum: number | null; maximum: number | null; proposed: number }
    /** The player is asked for a code: the decision is given `right` or `wrong`. */
    | { type: 'askCode'; ask: StoredAskCode }
    /** A grid of picture buttons, each place with what its list holds there. */
    | { type: 'grid'; grid: StoredGrid; items: readonly string[] }
    /** The end of the story, or of this path when an `[ending: …]` was reached. */
    | { type: 'end'; endingId: string | null }

/** Values held by each decision, by identifier. A decision nobody made yet is absent. */
export type DecisionState = Readonly<Record<string, readonly string[]>>

/**
 * Values of the counters changed so far, by identifier. A counter never changed holds its initial
 * value.
 */
export type CounterState = Readonly<Record<string, number>>

/** Names the player gave, by identifier of the asked name. */
export type NameState = Readonly<Record<string, string>>

/**
 * What each list changed so far holds, by identifier. A list never changed holds what it starts
 * with.
 */
export type ListState = Readonly<Record<string, readonly string[]>>

/** An option picked, in the order of the playthrough. */
export interface ChoiceRecord {
    choiceId: string
    optionId: string
}

export interface PlayerSnapshot {
    step: PlayerStep
    stage: StageState
    decisions: DecisionState
    counters: CounterState
    names: NameState
    /** Where the draws of `random` stand: going back to a stop draws again what was drawn from it. */
    seed: number
    /** Every option picked so far: the playthrough itself, from which it could be replayed. */
    choices: readonly ChoiceRecord[]
    /** What each list holds, by identifier, for those changed so far. Since 3.0. */
    lists?: ListState
}

/** The node a player stops at: a page, a choice or a question. Null at the end or before the start. */
export function nodeIdOf(step: PlayerStep): string | null {
    return step.type === 'page'
        ? step.page.id
        : step.type === 'choice'
            ? step.choice.id
            : step.type === 'ask' || step.type === 'askNumber' || step.type === 'askCode'
                ? step.ask.id
                : step.type === 'grid'
                    ? step.grid.id
                    : null
}
