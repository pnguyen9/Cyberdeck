<script setup lang="ts">
import type { DungeonMapDrawing } from '../player/dungeonMapDrawing'

/**
 * The squares seen of a dungeon from above, one unit each: rock, floor and doors, a door's lock drawn while it holds,
 * the letters of marks shown on the map, and the party's arrow pointing the way it faces. Squares never seen are left dark.
 */
defineProps<{ drawing: DungeonMapDrawing }>()

/** How far the arrow turns from north, by the way the party faces. */
const ARROW_TURNS = { north: 0, east: 90, south: 180, west: 270 } as const
</script>

<template>
    <svg
        class="dungeon-map-tiles"
        :viewBox="`0 0 ${drawing.columns} ${drawing.rows}`"
        aria-hidden="true"
    >
        <g
            v-for="tile in drawing.tiles"
            :key="tile.key"
            :class="tile.square"
            :data-square="tile.key"
        >
            <rect
                class="tile"
                :x="tile.x"
                :y="tile.y"
                width="1"
                height="1"
            />
            <rect
                v-if="tile.square !== 'rock' && tile.square !== 'floor'"
                class="door-leaf"
                :x="tile.x + 0.2"
                :y="tile.y + 0.38"
                width="0.6"
                height="0.24"
                :transform="tile.isUpright ? `rotate(90 ${tile.x + 0.5} ${tile.y + 0.5})` : undefined"
            />
            <text
                v-if="tile.letter !== undefined"
                class="letter"
                :x="tile.x + 0.5"
                :y="tile.y + 0.52"
            >{{ tile.letter }}</text>
            <circle
                v-if="tile.square === 'doorLocked'"
                class="lock"
                :cx="tile.x + 0.5"
                :cy="tile.y + 0.5"
                r="0.09"
            />
        </g>
        <polygon
            class="party"
            :data-square="drawing.party.key"
            :data-facing="drawing.party.facing"
            points="0.5,0.15 0.8,0.8 0.5,0.65 0.2,0.8"
            :transform="`translate(${drawing.party.x} ${drawing.party.y}) rotate(${ARROW_TURNS[drawing.party.facing]} 0.5 0.5)`"
        />
    </svg>
</template>

<style scoped>
.dungeon-map-tiles {
  display: block;
  width: 100%;
  height: 100%;
}

.tile {
  stroke: #05070b;
  stroke-width: 0.04;
}

.rock .tile {
  fill: #3a4257;
}

.floor .tile,
.doorOpen .tile,
.doorClosed .tile,
.doorLocked .tile {
  fill: #c9c2ae;
}

.door-leaf {
  fill: #7a4a24;
}

/* An open door: its leaf swung aside, a thin line along the way through. */
.doorOpen .door-leaf {
  fill: none;
  stroke: #7a4a24;
  stroke-width: 0.06;
}

.lock {
  fill: #f2c14e;
  stroke: #05070b;
  stroke-width: 0.03;
}

.letter {
  font: 700 0.62px system-ui, sans-serif;
  fill: #5a2d0c;
  text-anchor: middle;
  dominant-baseline: middle;
}

.party {
  fill: #e0433a;
  stroke: #05070b;
  stroke-width: 0.05;
  stroke-linejoin: round;
}
</style>
