<script setup lang="ts">
import { useTemplateRef, watch } from 'vue'
import type { PlayingVideo } from '../player/useCues'
import { usePlayerSurroundings } from '../player/playerSurroundings'

/** A video the story plays over the whole stage. */
const props = defineProps<{
    video: PlayingVideo
    showsCaptions: boolean
    /** The captions' language. */
    language: string
    volume: number
}>()
const emit = defineEmits<{ end: [] }>()

const { elements } = usePlayerSurroundings()
const videoElement = useTemplateRef<HTMLVideoElement>('video')

/**
 * Starts the video once it is shown. A browser that refuses to play sound before a click plays it
 * muted, so that it still plays.
 */
watch(videoElement, element => {
    if (element !== null) {
        elements.playVideo(element, props.volume).catch(() => emit('end'))
    }
})
</script>

<template>
    <div class="video-screen">
        <video
            ref="video"
            :src="video.url"
            playsinline
            @ended="emit('end')"
            @error="emit('end')"
        >
            <track
                v-if="video.captionsUrl !== null && showsCaptions"
                kind="captions"
                :src="video.captionsUrl"
                :srclang="language"
                default
            >
        </video>
    </div>
</template>

<style scoped>
.video-screen {
  position: absolute;
  inset: 0;
  background: #000;
}

.video-screen video {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.video-screen video::cue {
  font-size: calc(40px * var(--text-scale, 1));
  background: rgb(0 0 0 / 0.75);
}
</style>
