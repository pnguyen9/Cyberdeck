<script setup lang="ts">
import type { WalkPlaceShown } from '../player/useWalkPlace'

/**
 * The head of a walk's message box: the place's name, and a compass rose, north at the top like the dungeon's map,
 * its needle pointing the way the party faces and swinging with each quarter turn. Screen readers hear the name
 * through the walk's description, and the facing in it already.
 */
defineProps<{ place: WalkPlaceShown }>()
</script>

<template>
    <div class="walk-place">
        <svg
            class="walk-compass"
            viewBox="0 0 100 100"
        >
            <circle
                class="compass-ring"
                cx="50"
                cy="50"
                r="47"
            />
            <text
                v-for="point in place.points"
                :key="point.facing"
                class="compass-letter"
                :class="{ faced: point.isFaced }"
                :x="point.x"
                :y="point.y"
            >{{ point.letter }}</text>
            <g
                class="compass-needle"
                :class="{ swings: place.swings }"
                :style="{ transform: `rotate(${place.needleDegrees}deg)` }"
            >
                <polygon
                    class="needle-head"
                    points="50,27 56,50 44,50"
                />
                <polygon
                    class="needle-tail"
                    points="44,50 56,50 50,73"
                />
                <circle
                    class="needle-pin"
                    cx="50"
                    cy="50"
                    r="4"
                />
            </g>
        </svg>
        <span class="walk-place-name">{{ place.name }}</span>
    </div>
</template>

<style scoped>
/*
 * The name along the top of the message box, the compass in its top right corner: floated, so that the box's words
 * flow beside it and the panel takes no more height than the name's line.
 */
.walk-place-name {
  display: block;
  margin-bottom: 4px;
  overflow: hidden;
  font: 600 calc(30px * var(--text-scale, 1))/1.2 Gelasio, Georgia, serif;
  font-variant: small-caps;
  letter-spacing: 0.04em;
  color: #e8c68e;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.walk-compass {
  float: right;
  width: 96px;
  height: 96px;
  margin: -8px -16px 4px 24px;
}

.compass-ring {
  fill: rgb(20 14 9 / 0.85);
  stroke: rgb(214 170 110 / 0.7);
  stroke-width: 3;
}

.compass-letter {
  font: 700 19px Gelasio, Georgia, serif;
  fill: #8a7458;
  text-anchor: middle;
  dominant-baseline: central;
}

.compass-letter.faced {
  fill: #f2dcb4;
}

/* The needle turns about the rose's centre, as the view turns, or at once with less motion. */
.compass-needle {
  transform-origin: 50px 50px;
}

.compass-needle.swings {
  transition: transform var(--motion-ms, 200ms) ease-in-out;
}

.needle-head {
  fill: #d8553a;
}

.needle-tail {
  fill: #d6cbb8;
}

.needle-pin {
  fill: #2a1f16;
}
</style>
