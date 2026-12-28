<script setup lang="ts">
import { computed } from 'vue'
import type { CharacterLayersShown } from '../player/characterLayersShown'
import StagePicture from './StagePicture.vue'

/**
 * A character's picture, given by the slot, with the pictures laid on it: overlays behind it or in front, scaled
 * to its box, the last laid over the others, then the frame around the box, stretched by its edges.
 */
const props = defineProps<{ layers: CharacterLayersShown }>()
const behind = computed(() => props.layers.overlays.filter(overlay => overlay.behind))
const inFront = computed(() => props.layers.overlays.filter(overlay => !overlay.behind))
</script>

<template>
    <div class="layered">
        <StagePicture
            v-for="overlay in behind"
            :key="overlay.url"
            class="overlay behind"
            :url="overlay.url"
            alt=""
        />
        <slot />
        <StagePicture
            v-for="overlay in inFront"
            :key="overlay.url"
            class="overlay"
            :url="overlay.url"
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
