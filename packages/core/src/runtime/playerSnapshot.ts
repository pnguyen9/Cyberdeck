import type {
    DungeonMark,
    StoredAsk,
    StoredAskCode,
    StoredAskNumber,
    StoredChoice,
    StoredDungeon,
    StoredGrid,
    StoredPage,
    StoredWalk,
} from '../format/storyFormat'
import { nodeIdOfPage } from './observedPages'
import type { DungeonStates } from './dungeonWalk'
import type { TextAhead } from './observedPages'
import type { StageState } from './stageState'

export type PlayerStep =
    /** `then`: what is left of a text said over several pages, such as a grid's caption, before the story goes on. */
    | { type: 'page'; page: StoredPage; then?: TextAhead }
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
    /**
     * The party walks a dungeon, where it stands kept in the snapshot's `dungeons`. `marksOffered` are the
     * marks arriving on would do something as the walk was reached: the ways out whose condition holds and
     * the marks whose scene would play, which searches of the story follow as the ways on from the walk. `sight` is
     * how many whole squares the party sees as it stands now, and `sightFraction` how much light reaches the square
     * after them (`dungeonSightReach`). `line` is what the square stepped onto says, its values filled in, until the
     * party moves again.
     */
    | {
        type: 'walk'
        walk: StoredWalk
        dungeon: StoredDungeon
        marksOffered: readonly DungeonMark[]
        sight: number
        sightFraction: number
        line?: string
    }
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
    /** Where the party stands in each dungeon walked so far, by dungeon identifier. Since 3.13. */
    dungeons?: DungeonStates
}

/** The node a player stops at: a page, a choice or a question. Null at the end or before the start. */
export function nodeIdOf(step: PlayerStep): string | null {
    return step.type === 'page'
        ? nodeIdOfPage(step.page.id)
        : step.type === 'choice'
            ? step.choice.id
            : step.type === 'ask' || step.type === 'askNumber' || step.type === 'askCode'
                ? step.ask.id
                : step.type === 'grid'
                    ? step.grid.id
                    : step.type === 'walk'
                        ? step.walk.id
                        : null
}
