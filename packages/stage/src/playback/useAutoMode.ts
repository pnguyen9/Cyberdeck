import { onScopeDispose, ref, watch, type Ref } from 'vue'
import type { PlayerStep } from '@cyberdeck/core'
import type { ScheduledTask, Scheduler } from './timers'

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
 * Auto mode: pages move on by themselves. A page with a voice waits for its line, then a moment;
 * another waits a reading time from its length, once it is whole, so that text shown at once gets the
 * same time. Videos, title cards, panels, hidden text and whatever the player answers (a choice, a
 * name asked, a grid) hold it, and it goes on once answered. The end stops it, as any input of the
 * player's other than its own does on a page. Going back and loading answer nothing: they stop it anywhere.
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
