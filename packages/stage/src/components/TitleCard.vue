<script setup lang="ts">
import type { TitleCard } from '../playback/usePlayback'

/**
 * A chapter's title over the stage, before its text. The style `chapter title` and the game's CSS
 * give it its looks.
 */
defineProps<{
    card: TitleCard | null
    /** The default looks sit on the card and are inherited: a style's class on the title itself wins over them. */
    titleClasses: string[]
}>()
</script>

<template>
    <Transition name="title-card">
        <div
            v-if="card !== null"
            :key="card.chapterId"
            class="title-card"
            aria-live="polite"
        >
            <p
                class="title-card-text"
                :class="titleClasses"
            >{{ card.title }}</p>
        </div>
    </Transition>
</template>

<style scoped>
.title-card {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgb(0 0 0 / 0.55);
  font: 72px/1.25 Gelasio, Georgia, serif;
  letter-spacing: 0.04em;
  color: #f2f4f8;
  text-shadow: 0 4px 24px rgb(0 0 0 / 0.6);
  pointer-events: none;
}

.title-card-text {
  max-width: 80%;
  margin: 0;
  text-align: center;
}

.title-card-enter-active,
.title-card-leave-active {
  transition: opacity 0.6s ease;
}

.title-card-enter-from,
.title-card-leave-to {
  opacity: 0;
}
</style>
