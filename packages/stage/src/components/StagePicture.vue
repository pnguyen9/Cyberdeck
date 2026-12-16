<script setup lang="ts">
import { inject, useTemplateRef } from 'vue'
import { useMediaQueries } from '../app/mediaQuery'
import { LESS_MOTION } from '../settings/lessMotion'
import { usePictureSurroundings } from '../player/pictureSurroundings'
import { useStagePicture } from '../player/useStagePicture'

/**
 * A picture of the stage: a character, a background, an illustration, a grid's tile. An animated one
 * plays on a canvas, as `useStagePicture` says; a still one is a plain image. Classes given to the
 * component, for its size and place, go to the canvas or the image.
 */
const props = defineProps<{ url: string; alt: string }>()

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const surroundings = usePictureSurroundings()
const { shown } = useStagePicture({
    url: () => props.url,
    chosenLessMotion: inject(LESS_MOTION, null),
    mediaQueries: useMediaQueries(),
    pictures: surroundings.pictures,
    scheduler: surroundings.scheduler,
    draw: (animation, frameIndex) => surroundings.canvas.drawFrame(canvas.value, animation, frameIndex),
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
