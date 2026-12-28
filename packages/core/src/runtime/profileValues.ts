import type { ProjectDocument } from '../format/storyFormat'
import type { CounterState, DecisionState } from './playerSnapshot'

/** What the lasting decisions and counters held when the profile last played, which a new game starts with. */
export interface LastingValues {
    decisions: DecisionState
    counters: CounterState
}

/** What a profile remembers and the endings it has seen, which a game or a search of the story starts from. */
export interface ProfileMemory {
    memoryIds: readonly string[]
    endingIds: readonly string[]
}

/** What the profile remembers or the endings it has seen, changed by hand by an author testing the story. */
export type ProfileChange =
    | { type: 'memory'; memoryId: string; isHeld: boolean }
    | { type: 'ending'; endingId: string; isHeld: boolean }

/**
 * What lasts on the profile across playthroughs: the memories it holds and those a game took away,
 * the endings it has reached, and the lasting decisions and counters a new game starts with.
 * Going back in a game never undoes them.
 */
export class ProfileValues {
    private readonly rememberedIds = new Set<string>()
    /** Memories `[forget]` took away during this game, which the profile forgets too. */
    private readonly forgottenIds = new Set<string>()
    private readonly endingsSeenIds = new Set<string>()
    /** Decisions and counters declared `lasting`. */
    private readonly lastingDecisionIds: ReadonlySet<string>
    private readonly lastingCounterIds: ReadonlySet<string>
    private kept: LastingValues = { decisions: {}, counters: {} }

    constructor(project: Pick<ProjectDocument, 'decisions' | 'counters'>) {
        this.lastingDecisionIds = new Set(project.decisions.filter(decision => decision.lasting === true).map(decision => decision.id))
        this.lastingCounterIds = new Set(project.counters.filter(counter => counter.lasting === true).map(counter => counter.id))
    }

    /** Takes what the profile already remembers and the endings it has reached, from its progress. */
    useMemory(memory: ProfileMemory) {
        memory.memoryIds.forEach(memoryId => this.rememberedIds.add(memoryId))
        memory.endingIds.forEach(endingId => this.endingsSeenIds.add(endingId))
    }

    /** Memories of the profile, those added during this game included. */
    get memoryIds(): string[] {
        return [...this.rememberedIds]
    }

    /** Memories this game took away, so that the profile forgets them as well. */
    get forgottenMemoryIds(): string[] {
        return [...this.forgottenIds]
    }

    /** Endings the profile has reached, those of this game included. */
    get endingIds(): string[] {
        return [...this.endingsSeenIds]
    }

    isRemembered(memoryId: string): boolean {
        return this.rememberedIds.has(memoryId)
    }

    hasSeenEnding(endingId: string): boolean {
        return this.endingsSeenIds.has(endingId)
    }

    /** Plays a `[remember]` or a `[forget]`. */
    playMemory({ memoryId, forget }: { memoryId: string; forget?: true }) {
        if (forget === true) {
            this.forget(memoryId)
        } else {
            this.remember(memoryId)
        }
    }

    remember(memoryId: string) {
        this.rememberedIds.add(memoryId)
        this.forgottenIds.delete(memoryId)
    }

    forget(memoryId: string) {
        this.rememberedIds.delete(memoryId)
        this.forgottenIds.add(memoryId)
    }

    reachEnding(endingId: string) {
        this.endingsSeenIds.add(endingId)
    }

    /** Changes a memory or an ending seen by hand, which no single playthrough could give. */
    change(change: ProfileChange) {
        if (change.type === 'memory') {
            if (change.isHeld) {
                this.remember(change.memoryId)
            } else {
                this.forget(change.memoryId)
            }
            return
        }

        if (change.isHeld) {
            this.endingsSeenIds.add(change.endingId)
        } else {
            this.endingsSeenIds.delete(change.endingId)
        }
    }

    /** Takes the lasting values the profile kept, which the next game begins with. */
    useLasting(values: LastingValues) {
        this.kept = this.lastingOf(values)
    }

    /** What a new game starts with: the lasting values kept, each a copy of its own. */
    startingValues(): LastingValues {
        return { decisions: { ...this.kept.decisions }, counters: { ...this.kept.counters } }
    }

    /** Only the lasting decisions and counters of the values given. */
    lastingOf(values: LastingValues): LastingValues {
        return {
            decisions: Object.fromEntries(Object.entries(values.decisions).filter(([decisionId]) => this.lastingDecisionIds.has(decisionId))),
            counters: Object.fromEntries(Object.entries(values.counters).filter(([counterId]) => this.lastingCounterIds.has(counterId))),
        }
    }
}
