import { nextTick } from 'vue'
import type { Clock, Scheduler } from '../src/playback/timers'

interface Waiting {
    callback: () => void
    dueAt: number
    order: number
}

export interface FakeTimers {
    scheduler: Scheduler
    clock: Clock
    /**
     * Moves the time forward, running each callback when its time comes, in time order. After each
     * one, the watchers it triggered run, as they would before the browser's next timer.
     */
    pass: (milliseconds: number) => Promise<void>
    /** How many callbacks are waiting. */
    waitingCount: () => number
}

/** Timers driven by hand: nothing runs until the test passes the time. */
export function createFakeTimers(): FakeTimers {
    let now = 0
    let created = 0
    const waiting = new Set<Waiting>()

    const scheduler: Scheduler = {
        start(callback, milliseconds) {
            const entry = { callback, dueAt: now + Math.max(0, milliseconds), order: created++ }

            waiting.add(entry)
            return { cancel: () => waiting.delete(entry) }
        },
    }

    function nextDue(until: number): Waiting | undefined {
        const due = [...waiting].filter(entry => entry.dueAt <= until)

        return due.sort((first, second) => first.dueAt - second.dueAt || first.order - second.order)[0]
    }

    async function pass(milliseconds: number) {
        const until = now + milliseconds

        await nextTick()

        for (let entry = nextDue(until); entry !== undefined; entry = nextDue(until)) {
            waiting.delete(entry)
            now = entry.dueAt
            entry.callback()
            await nextTick()
        }
        now = until
    }

    return { scheduler, clock: { now: () => now }, pass, waitingCount: () => waiting.size }
}
