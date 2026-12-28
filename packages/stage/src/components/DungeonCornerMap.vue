<script setup lang="ts">
import type { GaugePlace } from '@cyberdeck/core'
import type { DungeonMapDrawing } from '../player/dungeonMapDrawing'
import { useStageMessages } from '../i18n/messages'
import DungeonMapTiles from './DungeonMapTiles.vue'

/**
 * The small map a dungeon may ask for, `[dungeon: Undercroft, map top right]`: a few squares around the party, in that
 * corner of the stage during a walk. A button opening the full map, as the enlarging arrows in its corner show; screen
 * readers hear the walk described in place of its squares.
 */
defineProps<{
    drawing: DungeonMapDrawing
    place: GaugePlace
    /** What the button does, and the key that does the same. */
    title: string
}>()
const emit = defineEmits<{ open: [] }>()
const messages = useStageMessages()
</script>

<template>
    <button
        class="corner-map"
        :class="place.replace(' ', '-')"
        :style="{ aspectRatio: `${drawing.columns} / ${drawing.rows}` }"
        :title="title"
        :aria-label="messages.player.dungeonMap"
        @click.stop="emit('open')"
    >
        <DungeonMapTiles :drawing="drawing" />
        <svg
            class="enlarge"
            viewBox="0 0 24 24"
            aria-hidden="true"
        >
            <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
        </svg>
    </button>
</template>

<style scoped>
.corner-map {
  scale: var(--column-scale, 1);
  position: absolute;
  width: var(--corner-map-width, 280px);
  box-sizing: border-box;
  padding: 6px;
  border: 3px solid rgb(158 234 255 / 0.55);
  border-radius: 8px;
  background: rgb(5 7 11 / 0.85);
  cursor: pointer;
  /* The framed view around it lets clicks through. */
  pointer-events: auto;
}

.corner-map:hover,
.corner-map:focus-visible {
  border-color: #9eeaff;
}

.corner-map:focus-visible {
  outline: 2px solid #9eeaff;
  outline-offset: 2px;
}

/* Over the corner of the frame, clear of the squares: the party and the letters stand in the outermost ones too. */
.enlarge {
  position: absolute;
  right: -20px;
  bottom: -20px;
  width: 36px;
  height: 36px;
  box-sizing: border-box;
  padding: 5px;
  border: 2px solid rgb(158 234 255 / 0.55);
  border-radius: 6px;
  background: #05070b;
  fill: none;
  stroke: #9eeaff;
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.corner-map:hover .enlarge {
  border-color: #9eeaff;
  background: #0e2a36;
}

/* In the band above the party's columns beside the view, the left one under the leave button. */
.top-left {
  transform-origin: 0 0;
  top: var(--column-band-top-left, 24px);
  left: var(--column-side, 24px);
}

.top-right {
  transform-origin: 100% 0;
  top: var(--column-band-top, 24px);
  right: var(--column-side, 24px);
}

/* Above the row of menu buttons, so that the map hides none of them. */
.bottom-left {
  transform-origin: 0 100%;
  bottom: calc(var(--quick-menu-top, 357px) + 16px);
  left: var(--column-side, 24px);
}

/* Above the row of menu buttons and the walk's movement buttons. */
.bottom-right {
  transform-origin: 100% 100%;
  bottom: var(--columns-bottom, 373px);
  right: var(--column-side, 24px);
}
</style>
