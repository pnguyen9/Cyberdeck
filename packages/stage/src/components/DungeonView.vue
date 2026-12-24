<script setup lang="ts">
import type { DungeonViews } from '../player/dungeonViews'
import { useDungeonView } from '../player/useDungeonView'
import type { ViewBox } from '../player/viewSheets'
import type { WalkScene } from '../player/walkScene'
import { SKETCH_HEIGHT, SKETCH_WIDTH } from '../player/wallSketch'
import ViewSheetCanvas from './ViewSheetCanvas.vue'

/**
 * What the party sees from a square of a dungeon, drawn on one canvas however many walls it shows. A picture that moves
 * by itself, or the name of one without a file, stands on its own between two canvases, at its place in the depth.
 */
const props = defineProps<{ scene: WalkScene; views: DungeonViews }>()
const { parts } = useDungeonView({ scene: () => props.scene, views: () => props.views })

const boxStyle = (box: ViewBox, light: number) => ({
    '--light': light,
    left: `${String(box.left / SKETCH_WIDTH * 100)}%`,
    top: `${String(box.top / SKETCH_HEIGHT * 100)}%`,
    width: `${String(box.width / SKETCH_WIDTH * 100)}%`,
    height: `${String(box.height / SKETCH_HEIGHT * 100)}%`,
})
</script>

<template>
    <template
        v-for="(part, place) in parts"
        :key="`${part.kind} ${place}`"
    >
        <ViewSheetCanvas
            v-if="part.kind === 'sheet'"
            class="view-part whole"
            :sheet="part.sheet"
            :views="views"
        />
        <img
            v-else-if="part.kind === 'moving'"
            class="view-part"
            :class="[part.fit, { mirrored: part.isMirrored, fading: part.light < 1 }]"
            :style="boxStyle(part.box, part.light)"
            :src="part.url"
            alt=""
        >
        <div
            v-else
            class="view-part named"
            :class="{ fading: part.light < 1 }"
            :style="boxStyle(part.box, part.light)"
        >
            <span class="walk-standing-name">{{ part.name }}</span>
        </div>
    </template>
</template>

<style scoped>
.view-part {
  position: absolute;
  display: block;
}

.whole {
  inset: 0;
  width: 100%;
  height: 100%;
}

.cover {
  object-fit: cover;
}

/* A picture standing in a square, its foot on the floor. */
.standing {
  object-fit: contain;
  object-position: bottom;
}

.mirrored {
  transform: scaleX(-1);
}

/* In the square past sight, which only a little light reaches, drawn as dim as that light. */
.fading {
  filter: brightness(var(--light));
}

/* A picture without a file: its name on a plate. */
.named {
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.walk-standing-name {
  margin-bottom: 8%;
  padding: 0.2em 0.6em;
  border: 2px solid #8a6a48;
  border-radius: 6px;
  background: rgb(20 14 9 / 0.85);
  font: 28px/1.2 Gelasio, Georgia, serif;
  color: #f0dcc0;
}
</style>
