import type { Clock, NextFrame, Scheduler } from '../playback/timers'

/** The browser's timers behind the player's scheduler. */
export function createBrowserScheduler(): Scheduler {
    return {
        start(callback, milliseconds) {
            const timer = setTimeout(callback, milliseconds)

            return { cancel: () => clearTimeout(timer) }
        },
    }
}

/** The page's own clock, which the system's time setting never moves. */
export function createBrowserClock(): Clock {
    return { now: () => performance.now() }
}

/** The system's date and time, which the player may set: for what is dated, as saves and backups are. */
export function currentDate(): Date {
    return new Date()
}

/** The browser's next animation frame. */
export const nextBrowserFrame: NextFrame = callback => {
    requestAnimationFrame(() => callback())
}
