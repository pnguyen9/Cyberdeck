import { onScopeDispose, readonly, ref, type Ref } from 'vue'
import type { ScheduledTask, Scheduler } from '../ports/timers'

/**
 * Players press keys and click quickly to get through text. Options start unfocused and ignore
 * clicks for a moment, so that a press meant for the previous page never picks an option.
 */
export const ARMING_DELAY_MILLISECONDS = 400

export interface Arming {
    /** Whether picks are taken yet. */
    isArmed: Readonly<Ref<boolean>>
    /** Takes no pick for a moment from now, then takes them. */
    rearm: () => void
    /** Takes no pick until the next `rearm`. */
    disarm: () => void
}

/** The moment options, cards or buildings wait after appearing before they take a pick; `onArmed` runs as they start to. */
export function useArming(scheduler: Scheduler, onArmed: () => void = () => {}): Arming {
    const isArmed = ref(false)
    let armingTimer: ScheduledTask | undefined

    function disarm() {
        armingTimer?.cancel()
        isArmed.value = false
    }

    onScopeDispose(() => armingTimer?.cancel())

    return {
        isArmed: readonly(isArmed),
        rearm: () => {
            disarm()
            armingTimer = scheduler.start(() => {
                isArmed.value = true
                onArmed()
            }, ARMING_DELAY_MILLISECONDS)
        },
        disarm,
    }
}
