import { afterEach, describe, expect, it } from 'vitest'
import { createFakeTimers, inScope, stopScopes } from '@cyberdeck/stage/testing'
import { usePinWait } from '../../src/profiles/pinWait'

afterEach(stopScopes)

/** A wait kept by a lock until `until`, on the system's time the fake timers move. */
function waitingUntil(until: number | null) {
    const timers = createFakeTimers()
    const lock = { until, endings: 0 }
    const wait = inScope(() => usePinWait({
        waitUntil: () => lock.until !== null && lock.until > timers.clock.now() ? lock.until : null,
        now: () => timers.clock.now(),
        scheduler: timers.scheduler,
        ended: () => lock.endings++,
    }))

    return { timers, lock, wait }
}

describe('the wait after wrong PINs', () => {
    it('counts the seconds left down as the time passes, and ends once', async () => {
        const { timers, lock, wait } = waitingUntil(65_000)

        wait.begin()
        expect(wait.waitSeconds.value).toBe(65)
        expect(wait.countdown.value).toBe('1:05')
        await timers.pass(6000)
        expect(wait.countdown.value).toBe('0:59')
        await timers.pass(60_000)
        expect(wait.waitEnds.value).toBeNull()
        expect(lock.endings).toBe(1)
        await timers.pass(5000)
        expect(lock.endings).toBe(1)
    })

    it('reads the wait from the lock on each tick, so a wait shortened there shows at once', async () => {
        const { timers, lock, wait } = waitingUntil(120_000)

        wait.begin()
        lock.until = 10_000
        await timers.pass(250)
        expect(wait.countdown.value).toBe('0:10')
        expect(wait.waitSeconds.value).toBe(120)
    })

    it('starts a wait given by a wrong PIN while the dialog is open', async () => {
        const { timers, lock, wait } = waitingUntil(null)

        wait.begin()
        expect(wait.waitEnds.value).toBeNull()
        await timers.pass(1000)
        lock.until = 31_000
        wait.start(lock.until)
        expect(wait.waitSeconds.value).toBe(30)
        expect(wait.countdown.value).toBe('0:30')
    })

    it('stops ticking with the dialog', async () => {
        const { timers, wait } = waitingUntil(5000)

        wait.begin()
        expect(timers.waitingCount()).toBe(1)
        stopScopes()
        await timers.pass(250)
        expect(timers.waitingCount()).toBe(0)
    })
})
