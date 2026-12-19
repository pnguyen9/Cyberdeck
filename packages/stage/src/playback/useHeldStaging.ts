import { computed, onScopeDispose, shallowRef, type ComputedRef, type Ref } from 'vue'
import type { StageState, StoryRuntime } from '@cyberdeck/core'
import type { ScheduledTask, Scheduler } from '../ports/timers'

export interface HeldStagingDependencies {
    runtime: Pick<StoryRuntime, 'playStagingPart'>
    scheduler: Scheduler
    /** Runs a runtime action and shows its new state, the cues it queued played. */
    act: (action: () => void) => void
}

export interface HeldStaging {
    /** The stage drawn while the staging held back plays, part after part. Null the rest of the time. */
    readonly stage: Readonly<Ref<StageState | null>>
    /** Whether held staging is playing: the buttons of the choice that stays are shown, but take no press. */
    readonly isPlaying: ComputedRef<boolean>
    /** Plays what the runtime held back on the way back to a choice whose buttons stay, each part after the last one's hold. */
    play: () => void
    /** Leaves what is left of it unplayed: the story moved elsewhere. */
    stop: () => void
}

/**
 * `[choice: Action below, buttons stay]`: back at the same choice, the pictures, sounds, fades and waits played on
 * the way show one part after another, each `[wait]` keeping the stage as it is for its time, while the choice's
 * buttons stay on screen.
 */
export function useHeldStaging(dependencies: HeldStagingDependencies): HeldStaging {
    const { runtime, scheduler, act } = dependencies
    const stage = shallowRef<StageState | null>(null)
    let nextPart: ScheduledTask | undefined

    function playNextPart() {
        // Typed wide, as TypeScript does not see the action below assign it.
        let played = null as ReturnType<StoryRuntime['playStagingPart']>

        act(() => {
            played = runtime.playStagingPart()
        })
        stage.value = played?.stage ?? null

        if (played !== null) {
            nextPart = scheduler.start(playNextPart, played.holdMs)
        }
    }

    function stop() {
        nextPart?.cancel()
        stage.value = null
    }

    onScopeDispose(() => nextPart?.cancel())
    return {
        stage,
        isPlaying: computed(() => stage.value !== null),
        play: () => {
            stop()
            playNextPart()
        },
        stop,
    }
}
