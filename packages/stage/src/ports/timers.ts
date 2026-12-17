/** A callback waiting for its time, which can be called off until then. */
export interface ScheduledTask {
    cancel(): void
}

/** Runs callbacks later: the browser's timers in the player, a hand-driven queue in tests. */
export interface Scheduler {
    start(callback: () => void, milliseconds: number): ScheduledTask
}

/** Milliseconds on a clock that only moves forward, for measuring how long something lasted. */
export interface Clock {
    now(): number
}

/** Calls back before the page's next frame is drawn: the browser's animation frame in the applications. */
export type NextFrame = (callback: () => void) => void
