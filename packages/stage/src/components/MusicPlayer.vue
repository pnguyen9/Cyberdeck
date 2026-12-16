<script setup lang="ts">
import { onUnmounted, useTemplateRef, watch } from 'vue'
import { usePlayerSurroundings } from '../player/playerSurroundings'

/** Plays `url` in a loop. Another track replaces it, and null stops it. `volume` goes from 0 to 1. */
const props = defineProps<{ url: string | null; volume: number }>()

const { elements } = usePlayerSurroundings()
const audio = useTemplateRef<HTMLAudioElement>('audio')

watch([() => props.url, audio], ([url, element]) => {
    if (element !== null) {
        elements.playMusic(element, url)
    }
}, { immediate: true })

onUnmounted(() => {
    if (audio.value !== null) {
        elements.playMusic(audio.value, null)
    }
})
</script>

<template>
    <audio
        ref="audio"
        :volume="volume"
        loop
    />
</template>
