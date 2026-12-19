<script setup lang="ts">
import type { CharacterLayersShown } from '../player/characterLayersShown'
import StagePicture from './StagePicture.vue'

/**
 * A character's picture, given by the slot, with the pictures laid on it: an overlay behind it or in front, scaled
 * to its box, then the frame around the box, stretched by its edges.
 */
defineProps<{ layers: CharacterLayersShown }>()
</script>

<template>
    <div class="layered">
        <StagePicture
            v-if="layers.overlay !== null && layers.overlay.behind"
            class="overlay behind"
            :url="layers.overlay.url"
            alt=""
        />
        <slot />
        <StagePicture
            v-if="layers.overlay !== null && !layers.overlay.behind"
            class="overlay"
            :url="layers.overlay.url"
            alt=""
        />
        <div
            v-if="layers.frame !== null"
            class="frame"
            :style="layers.frame.style"
        />
    </div>
</template>

<style scoped>
/* Its own layer: an overlay behind the picture stays in front of whatever is behind the character. */
.layered {
  position: relative;
  isolation: isolate;
}

.overlay,
.frame {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.overlay {
  width: 100%;
  height: 100%;
  object-fit: fill;
}

.behind {
  z-index: -1;
}

.frame {
  box-sizing: border-box;
}
</style>
