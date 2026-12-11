import { describe, expect, it } from 'vitest'
import type { Counter } from '../../src/format/storyFormat'
import { ClockCounters } from '../../src/runtime/clockCounters'

const counters: Counter[] = [
    { id: 'hour', name: 'hour', initial: 0, clock: 'hour' },
    { id: 'weekday', name: 'weekday', initial: 0, clock: 'weekday' },
    { id: 'away', name: 'time away', initial: 0, clock: 'timeAway' },
    { id: 'gold', name: 'gold', initial: 0 },
]

/** A Sunday at 22:30, in the local time of the computer running the tests. */
const sundayEvening = new Date(2026, 10, 8, 22, 30)

describe('ClockCounters', () => {
    it('leaves the counters as they are until a clock is given', () => {
        const held = { gold: 5 }

        expect(new ClockCounters({ counters }).read(held)).toBe(held)
    })

    it('leaves the counters as they are when the story has no clock counter', () => {
        const clock = new ClockCounters({ counters: [{ id: 'gold', name: 'gold', initial: 0 }] })

        clock.use({ now: () => sundayEvening, minutesAway: 10 })
        const held = { gold: 5 }

        expect(clock.read(held)).toBe(held)
    })

    it('reads the hour, the day of the week from Monday 1 and the whole minutes away', () => {
        const clock = new ClockCounters({ counters })

        clock.use({ now: () => sundayEvening, minutesAway: 90.7 })

        expect(clock.read({ gold: 5 })).toEqual({ gold: 5, hour: 22, weekday: 7, away: 90 })
    })

    it('counts no negative time away', () => {
        const clock = new ClockCounters({ counters })

        clock.use({ now: () => sundayEvening, minutesAway: -3 })

        expect(clock.read({})['away']).toBe(0)
    })

    it('tells which counters the clock gives', () => {
        const clock = new ClockCounters({ counters })

        expect(clock.gives('hour')).toBe(true)
        expect(clock.gives('gold')).toBe(false)
    })
})
