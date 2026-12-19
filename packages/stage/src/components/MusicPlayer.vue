<script setup lang="ts">
import { onUnmounted, useTemplateRef, watch } from 'vue'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import type { MusicHeard } from '../player/stageLayers'

/**
 * Plays the music's file in a loop, or once and then nothing. Another track replaces it, the same track asked once
 * again starts again, and none stops it. `volume` goes from 0 to 1.
 */
const props = defineProps<{ music: MusicHeard; volume: number }>()

const { elements } = usePlayerSurroundings()
const audio = useTemplateRef<HTMLAudioElement>('audio')

watch([() => props.music.url, () => props.music.once, audio], ([url, once, element]) => {
    if (element !== null) {
        elements.playMusic(element, url, once > 0)
    }
}, { immediate: true })

onUnmounted(() => {
    if (audio.value !== null) {
        elements.playMusic(audio.value, null, false)
    }
})
</script>

<template>
    <audio
        ref="audio"
        :volume="volume"
    />
</template>
