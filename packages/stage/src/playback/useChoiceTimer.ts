import { onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import type { PlayerStep } from '@cyberdeck/core'
import type { Clock, ScheduledTask, Scheduler } from '../ports/timers'

/** The time left to pick in the timed choice shown, and the whole time it gives. */
export interface ChoiceTime {
    step: PlayerStep
    leftMs: number
    limitMs: number
}

export interface ChoiceTimerDependencies {
    scheduler: Scheduler
    clock: Clock
    /** The step shown: the timer runs only on a timed choice. */
    step: () => PlayerStep
    /** Whether the choice is in view: a panel opened over it, or the text hidden, pauses its time. */
    isShown: () => boolean
    /** The player's setting that lets every choice wait for them. */
    isUntimed: () => boolean
    /** Picks the option the time running out leads to. */
    onTimeRunsOut: (optionId: string) => void
}

/**
 * The time left to pick in a timed choice, counted while the choice is shown: a panel opened over it
 * pauses it. Nothing counts when the player asked choices to wait for them.
 */
export function useChoiceTimer(dependencies: ChoiceTimerDependencies): Readonly<Ref<ChoiceTime | null>> {
    const { scheduler, clock } = dependencies
    const choiceTime = shallowRef<ChoiceTime | null>(null)
    let countdown: ScheduledTask | undefined
    let countdownStartedAt = 0

    watch([dependencies.step, dependencies.isShown, dependencies.isUntimed], ([step, isShown, untimed]) => {
        pauseCountdown()

        // Time runs only towards an option offered: one whose condition does not hold leaves the choice untimed.
        if (
            step.type !== 'choice'
            || step.choice.timeLimitMs === undefined
            || untimed
            || !step.choice.options.some(option => option.timeout === true)
        ) {
            choiceTime.value = null
            return
        }

        if (choiceTime.value?.step !== step) {
            choiceTime.value = { step, leftMs: step.choice.timeLimitMs, limitMs: step.choice.timeLimitMs }
        }

        if (isShown) {
            countdownStartedAt = clock.now()
            countdown = scheduler.start(timeRunsOut, choiceTime.value.leftMs)
        }
    })

    function pauseCountdown() {
        if (countdown === undefined) {
            return
        }
        countdown.cancel()
        countdown = undefined
        const time = choiceTime.value

        if (time !== null) {
            choiceTime.value = { ...time, leftMs: Math.max(0, time.leftMs - (clock.now() - countdownStartedAt)) }
        }
    }

    function timeRunsOut() {
        countdown = undefined
        const step = dependencies.step()
        const timeout = step.type === 'choice' ? step.choice.options.find(option => option.timeout === true) : undefined

        if (timeout !== undefined) {
            dependencies.onTimeRunsOut(timeout.id)
        }
    }

    onScopeDispose(() => countdown?.cancel())
    return choiceTime
}
