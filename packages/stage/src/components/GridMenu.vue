<script setup lang="ts">
import type { StageCatalog, StoredGrid } from '@cyberdeck/core'
import { nextTick, onMounted, useTemplateRef } from 'vue'
import StagePicture from './StagePicture.vue'
import type { Bindings } from '../input/bindings'
import { applyKeyUse } from '../input/keyUse'
import type { TouchSurroundings } from '../input/touchTracker'
import { useGridMenu } from '../player/useGridMenu'
import { useStageMessages } from '../i18n/messages'
import { usePlayerSurroundings } from '../player/playerSurroundings'

/**
 * A choice shown as rows of picture buttons. Each place shows the picture its list names, or the
 * value itself without one. The arrows move from tile to tile, and Enter or Space picks. The story's
 * own keys wait while the grid has the focus.
 *
 * - `start`: the tile focused first, which is the one picked last, so that the keyboard goes on from
 *   there.
 * - `bindings`: the player's. Their *Mark a tile* inputs mark on a grid that marks.
 * - `area`: what the grid may take on the stage, from `top` down, above the menu and clear of the
 *   gauges.
 * - `touchSurroundings`: the player's, for its long presses.
 * - `takesKeys`: whether the arrows are the grid's, false while a panel covers it.
 */
const props = defineProps<{
    grid: StoredGrid
    items: readonly string[]
    catalog: StageCatalog
    start: number
    bindings: Bindings
    area: { width: number; height: number; top: number }
    touchSurroundings: TouchSurroundings
    takesKeys: boolean
}>()
const emit = defineEmits<{ pick: [number: number]; mark: [number: number] }>()
const messages = useStageMessages()
const buttons = useTemplateRef<HTMLButtonElement[]>('buttons')

/** The number of the tile an element is in, from its button's `data-number`. */
function tileAt(target: EventTarget | null): number | null {
    const tile = target instanceof Element ? target.closest<HTMLElement>('.tile') : null
    const number = Number(tile?.dataset.number)

    return tile !== null && Number.isInteger(number) ? number : null
}

const menu = useGridMenu({
    grid: () => props.grid,
    items: () => props.items,
    catalog: () => props.catalog,
    bindings: () => props.bindings,
    area: () => props.area,
    touchSurroundings: props.touchSurroundings,
    tileAt,
    focusTile: number => void nextTick(() => buttons.value?.[number - 1]?.focus()),
    page: usePlayerSurroundings().page,
    takesKeys: () => props.takesKeys,
    pick: number => emit('pick', number),
    mark: number => emit('mark', number),
    messages: () => messages.value,
})
const { tiles, tileSize, gap, isEdgeToEdge, fontSize, focused } = menu

onMounted(() => menu.moveFocusTo(props.start))

function onKeydown(event: KeyboardEvent) {
    applyKeyUse(event, menu.pressKey({ key: event.key, code: event.code, isRepeat: event.repeat }))
}

function onTileButton(event: MouseEvent, number: number | null) {
    if (menu.onTileButton(event, number)) {
        event.preventDefault()
        event.stopPropagation()
    }
}

function onAreaButton(event: MouseEvent) {
    if (menu.onAreaButton(event)) {
        event.preventDefault()
        event.stopPropagation()
    }
}
</script>

<template>
    <div
        class="grid-menu"
        :class="{ 'edge-to-edge': isEdgeToEdge }"
        role="grid"
        :style="{ top: `${area.top}px`, gridTemplateColumns: `repeat(${grid.columns}, ${tileSize}px)`, gap: `${gap}px` }"
        @click.stop
        @mousedown="onAreaButton"
        @mouseup="onAreaButton"
        @contextmenu="onAreaButton"
        @keydown="onKeydown"
        @pointerdown="menu.onPointerDown"
        @pointermove="menu.onPointerMove"
        @pointerup="menu.onPointerUp"
        @pointercancel="menu.onPointerCancel"
    >
        <button
            v-for="tile in tiles"
            :key="tile.number"
            ref="buttons"
            class="tile"
            role="gridcell"
            :tabindex="tile.number === focused ? 0 : -1"
            :aria-label="tile.label"
            :style="{ width: `${tileSize}px`, height: `${tileSize}px`, fontSize: `${fontSize}px` }"
            :data-number="tile.number"
            @focus="menu.onTileFocus(tile.number)"
            @click="menu.onTileClick(tile.number)"
            @mousedown="onTileButton($event, null)"
            @mouseup="onTileButton($event, tile.number)"
            @contextmenu="onTileButton($event, tile.number)"
        >
            <StagePicture
                v-if="tile.url !== null"
                class="picture"
                :url="tile.url"
                alt=""
            />
            <span
                v-else-if="tile.item !== ''"
                class="value"
            >{{ tile.item }}</span>
        </button>
    </div>
</template>

<style scoped>
.grid-menu {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  display: grid;
}

.tile {
  display: grid;
  place-items: center;
  padding: 0;
  overflow: hidden;
  border: 2px solid rgb(120 220 255 / 0.35);
  border-radius: 8px;
  background: rgb(8 10 16 / 0.75);
  color: #f2f4f8;
  font-family: system-ui, sans-serif;
  cursor: pointer;
}

.tile:hover,
.tile:focus-visible {
  outline: none;
  border-color: #9eeaff;
  box-shadow: 0 0 18px rgb(0 200 255 / 0.35);
}

/* Tiles edge to edge: the picture fills the tile and draws its own border, if it has one. */
.edge-to-edge .tile {
  border: none;
  border-radius: 0;
}

/*
 * Over tiles edge to edge, the tile pointed at or holding the focus rises above its neighbours in a cyan ring
 * edged in black, which shows on light pictures and dark ones alike.
 */
.edge-to-edge .tile:hover,
.edge-to-edge .tile:focus-visible {
  position: relative;
  z-index: 1;
  outline: 4px solid #9eeaff;
  outline-offset: 0;
  box-shadow: 0 0 0 8px #05070c;
}

.picture {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
