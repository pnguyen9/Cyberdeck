import type { Clock, Scheduler } from '../playback/timers'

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
