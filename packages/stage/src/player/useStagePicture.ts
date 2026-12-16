/**
 * A picture of the stage as it plays: a character, a background, an illustration, a grid's tile.
 *
 * An animated picture (GIF, WebP, PNG) is played here, frame by frame, from its first frame each time
 * it is shown. A browser left to play it may play it only once per page: Firefox shows its last frame
 * from then on. Once played, it holds its last frame. Players who ask for less motion see that last
 * frame at once. A still picture, or any picture in a browser that cannot decode frames, is a plain
 * image.
 *
 * A new picture is shown once ready, decoded: until then the one before stays, so that an expression
 * changes without a blink, and a first picture stays hidden until it can be drawn whole.
 */

import { nextTick, onScopeDispose, shallowRef, watch, type Ref, type ShallowRef } from 'vue'
import { required } from '@cyberdeck/core'
import type { MediaQueries } from '../app/mediaQuery'
import type { ScheduledTask, Scheduler } from '../playback/timers'
import { systemAsksLessMotion } from '../settings/lessMotion'
import type { AnimatedPictures, DecodedAnimation } from './animatedPictures'

export interface StagePictureDependencies {
    url: () => string
    /** The player's choice of motion. Null outside the player, where the system's is followed. */
    chosenLessMotion: Readonly<Ref<boolean>> | null
    mediaQueries: MediaQueries
    pictures: AnimatedPictures
    scheduler: Scheduler
    /** Draws a frame of the picture shown, on the canvas the view shows for it. */
    draw: (animation: DecodedAnimation, frameIndex: number) => void
}

/** The picture drawn, with its frames when it moves. */
export interface StagePictureShown {
    url: string
    animation: DecodedAnimation | null
}

export interface StagePicture {
    /** Null until the first picture is ready. */
    shown: Readonly<ShallowRef<StagePictureShown | null>>
}

export function useStagePicture(dependencies: StagePictureDependencies): StagePicture {
    const { pictures, scheduler, draw } = dependencies
    const shown = shallowRef<StagePictureShown | null>(null)
    let frameTimer: ScheduledTask | undefined
    /** Counts the pictures asked for, so that one ready after another was asked is let go. */
    let showing = 0

    function asksLessMotion() {
        return dependencies.chosenLessMotion?.value ?? systemAsksLessMotion(dependencies.mediaQueries)
    }

    /** Plays from the first frame, as many times as the file says. The last frame stays. */
    function play(animation: DecodedAnimation, round = 0, frameIndex = 0) {
        draw(animation, frameIndex)
        const isLastFrame = frameIndex === animation.frames.length - 1

        if (isLastFrame && round >= animation.repetitions) {
            return
        }
        frameTimer = scheduler.start(
            () => play(animation, isLastFrame ? round + 1 : round, isLastFrame ? 0 : frameIndex + 1),
            required(animation.frames[frameIndex], 'frame').durationMs,
        )
    }

    function show(url: string, animation: DecodedAnimation | null) {
        frameTimer?.cancel()
        const before = shown.value

        shown.value = { url, animation }

        if (before !== null) {
            pictures.releaseAnimation(before.url)
        }
    }

    watch(dependencies.url, async url => {
        const thisShowing = ++showing
        const ready = pictures.readyPicture(url)
        const animation = ready !== undefined ? ready : await pictures.readiedPicture(url)

        if (thisShowing !== showing) {
            pictures.releaseAnimation(url)
            return
        }
        show(url, animation)

        if (animation === null) {
            return
        }
        // The view draws the canvas for the new picture once it renders.
        await nextTick()

        if (thisShowing !== showing) {
            return
        }

        if (asksLessMotion()) {
            // Less motion: a picture that plays once shows where it ends, one that loops where it starts.
            draw(animation, Number.isFinite(animation.repetitions) ? animation.frames.length - 1 : 0)
        } else {
            play(animation)
        }
    }, { immediate: true })

    onScopeDispose(() => {
        frameTimer?.cancel()
        showing++

        if (shown.value !== null) {
            pictures.releaseAnimation(shown.value.url)
        }
    })

    return { shown }
}
