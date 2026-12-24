<script setup lang="ts">
import { onMounted, useTemplateRef, watch } from 'vue'
import type { DungeonViews } from '../player/dungeonViews'
import type { ViewSheet } from '../player/viewSheets'

/** A sheet of a dungeon's view, drawn on one canvas that the page scales to the view's window. */
const props = defineProps<{ sheet: ViewSheet; views: DungeonViews }>()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')

function draw() {
    if (canvas.value !== null) {
        props.views.show(canvas.value, props.sheet)
    }
}

onMounted(draw)
watch(() => props.sheet, draw, { flush: 'post' })
</script>

<template>
    <canvas
        ref="canvas"
        class="view-sheet"
        :data-layers="sheet.layers.join(', ')"
    />
</template>
