import type { ClockValue, ProjectDocument } from '../format/storyFormat'
import type { CounterState } from './playerSnapshot'

/** The player's clock, and how long the profile was away from the game, in minutes. */
export interface PlayerClock {
    now: () => Date
    minutesAway: number
}

/**
 * The counters the clock gives: the hour, the day of the week, the time away, the time now. They
 * hold what the player's clock reads as the story plays, and 0 until a clock is given.
 */
export class ClockCounters {
    private readonly counters: readonly { id: string; clock: ClockValue }[]
    private clock: PlayerClock | null = null

    constructor(project: Pick<ProjectDocument, 'counters'>) {
        this.counters = project.counters.flatMap(counter =>
            counter.clock === undefined ? [] : [{ id: counter.id, clock: counter.clock }])
    }

    use(clock: PlayerClock) {
        this.clock = clock
    }

    /** Whether the clock gives this counter. */
    gives(counterId: string): boolean {
        return this.counters.some(counter => counter.id === counterId)
    }

    /** The counters given, with the clock's counters as the clock reads now. The same object when there is nothing to read. */
    read(counters: CounterState): CounterState {
        if (this.counters.length === 0 || this.clock === null) {
            return counters
        }

        const now = this.clock.now()
        const values: Record<ClockValue, number> = {
            hour: now.getHours(),
            // Monday 1 to Sunday 7, as most of the world counts the days of the week.
            weekday: ((now.getDay() + 6) % 7) + 1,
            timeAway: Math.max(0, Math.floor(this.clock.minutesAway)),
            now: Math.floor(now.getTime() / 1000),
        }
        const read = { ...counters }

        for (const counter of this.counters) {
            read[counter.id] = values[counter.clock]
        }
        return read
    }
}
