<script setup lang="ts">
import type { MapCurve, MapLayout } from '../map/mapLayout'
import type { MapCurveLabel } from '../map/useMapView'

/** The map's lines, those standing out (`highlightedCurves`) drawn again over the others, and their labels. */
defineProps<{
    layout: MapLayout
    highlightedCurves: readonly MapCurve[]
    labels: readonly MapCurveLabel[]
}>()
</script>

<template>
    <svg
        class="curves"
        :width="layout.width"
        :height="layout.height"
        aria-hidden="true"
    >
        <path
            v-for="curve in layout.curves"
            :key="curve.key"
            :d="curve.path"
            :data-under="curve.isUnder ? '' : undefined"
        />
        <path
            v-for="curve in highlightedCurves"
            :key="`${curve.key}/highlighted`"
            class="highlighted"
            :d="curve.path"
        />
        <text
            v-for="label in labels"
            :key="`${label.key}/label`"
            class="line-label"
            :class="{ highlighted: label.isHighlighted }"
            :x="label.x"
            :y="label.y"
        >{{ label.text }}</text>
    </svg>
</template>

<style scoped>
.curves {
  position: absolute;
  inset: 0;
  overflow: visible;
}

.curves path {
  fill: none;
  stroke: #3e6f80;
  stroke-width: 2;
}

.curves path.highlighted {
  stroke: #9eeaff;
  stroke-width: 3.5;
}

.curves .line-label {
  font-size: 13px;
  fill: #8cc4d4;
  stroke: #0b0d12;
  stroke-width: 3px;
  paint-order: stroke;
}

.curves .line-label.highlighted {
  font-weight: 600;
  fill: #9eeaff;
}
</style>
