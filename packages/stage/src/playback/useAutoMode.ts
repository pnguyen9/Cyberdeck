import { onScopeDispose, ref, watch, type Ref } from 'vue'
import type { PlayerStep } from '@cyberdeck/core'
import type { ScheduledTask, Scheduler } from '../ports/timers'

/** In auto mode, the pause after a voice heard to its end. */
export const AUTO_PAUSE_AFTER_VOICE_MILLISECONDS = 700
/** In auto mode, the pause after a page, on top of its reading time. */
export const AUTO_PAUSE_MILLISECONDS = 1000

export interface AutoModeDependencies {
    scheduler: Scheduler
    step: () => PlayerStep
    isTypingComplete: () => boolean
    /** A video, a title card, a panel or hidden text, each of which holds auto mode. */
    isVideoPlaying: () => boolean
    isTitleCardShown: () => boolean
    isPanelOpen: () => boolean
    isTextHidden: () => boolean
    /** A voice or the page read aloud: auto mode waits for its end. */
    isVoicePlaying: () => boolean
    wasVoiceHeard: () => boolean
    /** Characters a second the player reads at. */
    autoSpeed: () => number
    /** Moves the story on, as auto mode does by itself. */
    moveOn: () => void
}

/**
 * Auto mode: pages move on by themselves. A page with a voice waits for the line to end, then a
 * moment. Any other page waits a reading time based on its length, counted once the page is whole,
 * so that text shown at once gets the same time.
 *
 * Videos, title cards, panels and hidden text hold auto mode, and so does whatever the player
 * answers: a choice, a name asked, a grid. It goes on once answered. The end of the story stops it.
 * On a page, any input of the player's other than auto mode's own stops it too. Going back and
 * loading are not answers: they stop it wherever they happen.
 */
export function useAutoMode(dependencies: AutoModeDependencies): Ref<boolean> {
    const isAuto = ref(false)
    let autoMove: ScheduledTask | undefined

    watch(
        [
            isAuto,
            dependencies.step,
            dependencies.isTypingComplete,
            dependencies.isVoicePlaying,
            dependencies.isVideoPlaying,
            dependencies.isPanelOpen,
            dependencies.isTitleCardShown,
            dependencies.isTextHidden,
        ],
        () => {
            autoMove?.cancel()

            if (!isAuto.value) {
                return
            }
            const step = dependencies.step()

            if (step.type === 'end') {
                isAuto.value = false
                return
            }

            if (step.type !== 'page') {
                return
            }

            if (
                !dependencies.isTypingComplete()
                || dependencies.isVoicePlaying()
                || dependencies.isVideoPlaying()
                || dependencies.isPanelOpen()
                || dependencies.isTitleCardShown()
                || dependencies.isTextHidden()
            ) {
                return
            }
            const readingMilliseconds = Array.from(step.page.text).length / dependencies.autoSpeed() * 1000

            autoMove = dependencies.scheduler.start(() => {
                if (isAuto.value && dependencies.step() === step) {
                    dependencies.moveOn()
                }
            }, dependencies.wasVoiceHeard() ? AUTO_PAUSE_AFTER_VOICE_MILLISECONDS : AUTO_PAUSE_MILLISECONDS + readingMilliseconds)
        },
    )

    onScopeDispose(() => autoMove?.cancel())
    return isAuto
}
