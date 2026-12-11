import type { ScheduledTask, Scheduler } from '@cyberdeck/stage'
import { computed, onScopeDispose, ref } from 'vue'

/** How often the countdown is read again, so that its seconds change on time. */
const TICK_MILLISECONDS = 250

export interface PinWaitOptions {
    /** When tries are allowed again for the profile, as its lock keeps it. Null when they are allowed. */
    waitUntil: () => number | null
    /** The system's time in milliseconds, the clock the locks keep their waits in. */
    now: () => number
    scheduler: Scheduler
    /** Called on the tick the wait ends. */
    ended: () => void
}

/**
 * The wait that too many wrong PINs impose, counted down in seconds while the dialog is open. The
 * wait is read from the lock again on every tick: it is kept with the lock, so a reload does not end it.
 */
export function usePinWait({ waitUntil, now, scheduler, ended }: PinWaitOptions) {
    /** While the player waits, when that ends. */
    const waitEnds = ref<number | null>(null)
    /** The whole wait, said once to screen readers. The ticking countdown is only seen. */
    const waitSeconds = ref(0)
    const clock = ref(now())
    const secondsLeft = computed(() => waitEnds.value === null ? 0 : Math.max(1, Math.ceil((waitEnds.value - clock.value) / 1000)))
    const countdown = computed(() => `${String(Math.floor(secondsLeft.value / 60))}:${String(secondsLeft.value % 60).padStart(2, '0')}`)

    /** A wait begins, or none: `until` as the locks tell it. */
    function start(until: number | null) {
        clock.value = now()
        waitEnds.value = until

        if (until !== null) {
            waitSeconds.value = Math.max(1, Math.ceil((until - clock.value) / 1000))
        }
    }

    function tick() {
        clock.value = now()

        if (waitEnds.value !== null) {
            waitEnds.value = waitUntil()

            if (waitEnds.value === null) {
                ended()
            }
        }
    }

    let ticking: ScheduledTask | undefined

    function tickAgainLater() {
        ticking = scheduler.start(() => {
            tick()
            tickAgainLater()
        }, TICK_MILLISECONDS)
    }

    /** Starts counting, from the wait the profile has as the dialog opens. */
    function begin() {
        start(waitUntil())
        tickAgainLater()
    }
    onScopeDispose(() => ticking?.cancel())

    return { waitEnds, waitSeconds, countdown, begin, start }
}
