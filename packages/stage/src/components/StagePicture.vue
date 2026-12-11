<script setup lang="ts">
import { required } from '@cyberdeck/core'
import { inject, nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { useMediaQueries } from '../app/mediaQuery'
import type { ScheduledTask } from '../playback/timers'
import { LESS_MOTION, systemAsksLessMotion } from '../settings/lessMotion'
import type { DecodedAnimation } from '../player/animatedPictures'
import { usePictureSurroundings } from '../player/pictureSurroundings'

/**
 * A picture of the stage: a character, a background, an illustration, a grid's tile.
 *
 * An animated picture (GIF, WebP, PNG) is played here, frame by frame on a canvas, from its first
 * frame each time it is shown. A browser left to play it may play it only once per page: Firefox
 * shows its last frame from then on. Once played, it holds its last frame. Players who ask for less
 * motion see that last frame at once. A still picture, or any picture in a browser that cannot decode
 * frames, is a plain image. Classes given to the component, for its size and place, go to the
 * canvas or the image.
 *
 * A new picture is shown once ready, decoded: until then the one before stays, so that an expression
 * changes without a blink, and a first picture stays hidden rather than drawn in pieces.
 */
const props = defineProps<{ url: string; alt: string }>()

/** The picture drawn, with its frames when it moves. Null until the first one is ready. */
const shown = shallowRef<{ url: string; animation: DecodedAnimation | null } | null>(null)
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
/** The player's choice of motion. Outside the player, the system's. */
const lessMotion = inject(LESS_MOTION, null)
const mediaQueries = useMediaQueries()
const { pictures, scheduler } = usePictureSurroundings()
let frameTimer: ScheduledTask | undefined
let showing = 0

function draw(decoded: DecodedAnimation, frameIndex: number) {
    const context = canvas.value?.getContext('2d')

    if (context == null) {
        return
    }
    context.clearRect(0, 0, decoded.width, decoded.height)
    context.drawImage(required(decoded.frames[frameIndex], 'frame').bitmap, 0, 0)
}

/** Plays from the first frame, as many times as the file says. The last frame stays. */
function play(decoded: DecodedAnimation, round = 0, frameIndex = 0) {
    draw(decoded, frameIndex)
    const isLastFrame = frameIndex === decoded.frames.length - 1

    if (isLastFrame && round >= decoded.repetitions) {
        return
    }
    frameTimer = scheduler.start(
        () => play(decoded, isLastFrame ? round + 1 : round, isLastFrame ? 0 : frameIndex + 1),
        required(decoded.frames[frameIndex], 'frame').durationMs,
    )
}

function show(url: string, decoded: DecodedAnimation | null) {
    frameTimer?.cancel()
    const before = shown.value

    shown.value = { url, animation: decoded }

    if (before !== null) {
        pictures.releaseAnimation(before.url)
    }
}

watch(() => props.url, async url => {
    const thisShowing = ++showing
    const ready = pictures.readyPicture(url)
    const decoded = ready !== undefined ? ready : await pictures.readiedPicture(url)

    if (thisShowing !== showing) {
        pictures.releaseAnimation(url)
        return
    }
    show(url, decoded)

    if (decoded === null) {
        return
    }
    await nextTick()

    if (thisShowing !== showing) {
        return
    }

    if (lessMotion?.value ?? systemAsksLessMotion(mediaQueries)) {
        // Less motion: a picture that plays once shows where it ends, one that loops where it starts.
        draw(decoded, Number.isFinite(decoded.repetitions) ? decoded.frames.length - 1 : 0)
    } else {
        play(decoded)
    }
}, { immediate: true })

onBeforeUnmount(() => {
    frameTimer?.cancel()
    showing++

    if (shown.value !== null) {
        pictures.releaseAnimation(shown.value.url)
    }
})
</script>

<template>
    <canvas
        v-if="shown?.animation != null"
        :key="shown.url"
        ref="canvas"
        :width="shown.animation.width"
        :height="shown.animation.height"
        :role="alt === '' ? undefined : 'img'"
        :aria-label="alt === '' ? undefined : alt"
        :aria-hidden="alt === '' ? 'true' : undefined"
    />
    <img
        v-else
        :class="{ pending: shown === null }"
        :src="shown?.url ?? url"
        :alt="alt"
        draggable="false"
    >
</template>

<style scoped>
.pending {
  visibility: hidden;
}
</style>
