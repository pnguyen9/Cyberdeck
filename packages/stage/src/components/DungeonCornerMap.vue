<script setup lang="ts">
import type { GaugePlace } from '@cyberdeck/core'
import type { DungeonMapDrawing } from '../player/dungeonMapDrawing'
import DungeonMapTiles from './DungeonMapTiles.vue'

/**
 * The small map a dungeon may ask for, `[dungeon: Undercroft, map top right]`: a few squares around the party, in that
 * corner of the stage during a walk. Screen readers hear the walk described instead, and the full map on demand.
 */
defineProps<{ drawing: DungeonMapDrawing; place: GaugePlace }>()
</script>

<template>
    <div
        class="corner-map"
        :class="place.replace(' ', '-')"
        :style="{ aspectRatio: `${drawing.columns} / ${drawing.rows}` }"
        aria-hidden="true"
    >
        <DungeonMapTiles :drawing="drawing" />
    </div>
</template>

<style scoped>
.corner-map {
  position: absolute;
  width: var(--corner-map-width, 280px);
  box-sizing: border-box;
  padding: 6px;
  border: 3px solid rgb(158 234 255 / 0.55);
  border-radius: 8px;
  background: rgb(5 7 11 / 0.85);
  pointer-events: none;
}

/* In the band above the party's columns beside the view, the left one under the leave button. */
.top-left {
  top: var(--column-band-top-left, 24px);
  left: var(--column-side, 24px);
}

.top-right {
  top: var(--column-band-top, 24px);
  right: var(--column-side, 24px);
}

/* Above the row of menu buttons, so that the map hides none of them. */
.bottom-left {
  bottom: calc(var(--quick-menu-top, 357px) + 16px);
  left: var(--column-side, 24px);
}

/* Above the row of menu buttons, the walk's movement buttons standing under it. */
.bottom-right {
  bottom: calc(var(--quick-menu-top, 357px) + 16px);
  right: var(--column-side, 24px);
}
</style>
