import { computed, onScopeDispose, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import type { PlayerSnapshot, StageState } from '@cyberdeck/core'
import type { ScheduledTask, Scheduler } from '../ports/timers'

/**
 * The stage as drawn. While a fade out darkens the screen, it is the stage as it was before, so that
 * what the story changes after `[fade out]` (a background, a tint, characters) appears only once the
 * screen is covered.
 */
export function useCoveredStage(snapshot: Readonly<Ref<PlayerSnapshot>>, scheduler: Scheduler): ComputedRef<StageState> {
    const stageBeforeCover = shallowRef<StageState | null>(null)
    let uncovering: ScheduledTask | undefined

    watch(() => snapshot.value.stage, (stage, before) => {
        if (stage.cover === null) {
            uncovering?.cancel()
            stageBeforeCover.value = null
        } else if (before.cover === null && stage.coverFadeMs > 0) {
            uncovering?.cancel()
            stageBeforeCover.value = before
            uncovering = scheduler.start(() => { stageBeforeCover.value = null }, stage.coverFadeMs)
        }
    })
    onScopeDispose(() => uncovering?.cancel())
    return computed(() => stageBeforeCover.value ?? snapshot.value.stage)
}
