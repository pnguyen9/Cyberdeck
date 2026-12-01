<script lang="ts">
/** How far the gauges' stacks reach into the stage from its edges: see `reach`. */
export interface GaugeReach {
  top: number
  bottom: number
  side: number
}
</script>

<script setup lang="ts">
import { computed, onUnmounted } from 'vue'
import { GAUGE_PLACES, type GaugeColor, type ShownGauge } from '@cyberdeck/core'
import { useMessages } from '../i18n/locale'
import { playerMessages } from '../i18n/playerMessages'

/**
 * Counters shown as bars, `[gauge]`, in the corners of the stage: each bar slides to what its counter
 * holds as the story changes it, at once for players who ask for less motion. Without a colour of its
 * own, a bar goes from green to gold to red as it empties, as health does.
 */
const props = defineProps<{ gauges: readonly ShownGauge[]; lessMotion: boolean }>()
/**
 * How far the stacks reach into the stage, in its pixels: the top ones from its top edge, the bottom
 * ones from its bottom edge, the widest from its side; 0 where none stands. A grid keeps clear of them.
 */
const emit = defineEmits<{ reach: [reach: GaugeReach] }>()

const COLORS: Readonly<Record<GaugeColor, string>> = {
  green: '#5fd97a',
  blue: '#6cb8ff',
  red: '#ff6b6b',
  gold: '#f2c94c',
  purple: '#b48cff',
  pink: '#ff8cc6',
}

function colorOf(gauge: ShownGauge): string {
  if (gauge.color !== null) {
    return COLORS[gauge.color]
  }
  return gauge.share > 0.5 ? COLORS.green : gauge.share > 0.2 ? COLORS.gold : COLORS.red
}

const text = useMessages(playerMessages)

const corners = computed(() => {
  const shown = GAUGE_PLACES
    .map(place => ({ place, gauges: props.gauges.filter(gauge => gauge.place === place) }))
    .filter(corner => corner.gauges.length > 0)
  const sideOf = (place: string) => place.split(' ')[1]
  return shown.map(corner => ({ ...corner, sharesSide: shown.some(other => other !== corner && sideOf(other.place) === sideOf(corner.place)) }))
})

/** The stacks shown, measured as they grow or shrink. */
const cornerElements = new Map<string, HTMLElement>()
const observer = new ResizeObserver(emitReach)
onUnmounted(() => observer.disconnect())

function keepCorner(place: string, element: unknown) {
  const previous = cornerElements.get(place)
  if (element === previous) {
    return
  }
  if (previous !== undefined) {
    observer.unobserve(previous)
    cornerElements.delete(place)
  }
  if (element instanceof HTMLElement) {
    cornerElements.set(place, element)
    observer.observe(element)
  } else {
    emitReach()
  }
}

function emitReach() {
  const reach = { top: 0, bottom: 0, side: 0 }
  for (const [place, element] of cornerElements) {
    const stage = element.parentElement
    const fromSide = place.endsWith('left') ? element.offsetLeft + element.offsetWidth : (stage?.clientWidth ?? 0) - element.offsetLeft
    reach.side = Math.max(reach.side, fromSide)
    if (place.startsWith('top')) {
      reach.top = Math.max(reach.top, element.offsetTop + element.offsetHeight)
    } else {
      reach.bottom = Math.max(reach.bottom, (stage?.clientHeight ?? 0) - element.offsetTop)
    }
  }
  emit('reach', reach)
}
</script>

<template>
  <div class="gauges" :class="{ 'less-motion': lessMotion }">
    <div v-for="corner in corners" :key="corner.place" :ref="element => keepCorner(corner.place, element)" class="corner" :class="[corner.place.replace(' ', '-'), { 'shares-side': corner.sharesSide }]">
      <div
        v-for="gauge in corner.gauges"
        :key="gauge.counterId"
        class="gauge"
        role="meter"
        :aria-label="gauge.label"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(gauge.share * 100)"
        :aria-valuetext="gauge.numbers === null ? `${Math.round(gauge.share * 100)}%` : text.gaugeNumbers(gauge.numbers.held, gauge.numbers.maximum)"
      >
        <div class="heading">
          <span class="label">{{ gauge.label }}</span>
          <span v-if="gauge.numbers !== null" class="numbers">{{ gauge.numbers.held }} / {{ gauge.numbers.maximum }}</span>
        </div>
        <div class="track">
          <div class="fill" :style="{ transform: `scaleX(${gauge.share})`, background: colorOf(gauge) }" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gauges {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.corner {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 14px;
  /* As wide as the longest name needs, from a width that grows with the text up to half the stage. */
  width: max-content;
  min-width: min(460px * var(--text-scale, 1), 50% - 72px);
  max-width: calc(50% - 72px);
}

/* Where the menu's top edge stands on each side: folded, it leaves the left side free down to its row. */
.top-left,
.bottom-left {
  --menu-top: var(--quick-menu-top-left, var(--quick-menu-top, 357px));
}

.top-right,
.bottom-right {
  --menu-top: var(--quick-menu-top, 357px);
}

.top-left {
  top: 36px;
  left: 48px;
}

.top-right {
  top: 36px;
  right: 48px;
}

/*
 * Two stacks on one side share the height between the top and the menu, half each, so that they never
 * overlap however large the interface is drawn: the gauges beyond a stack's half are cut off. The
 * shadows show past the cut, which each half leaves room for.
 */
.shares-side {
  max-height: calc((100% - 36px - var(--menu-top) - 17px - 14px) / 2 - 24px);
  overflow: clip;
  overflow-clip-margin: 24px;
}

/* Above the row of buttons over the text box, which rises with a larger text. */
.bottom-left {
  bottom: calc(var(--menu-top) + 17px);
  left: 48px;
}

.bottom-right {
  bottom: calc(var(--menu-top) + 17px);
  right: 48px;
}

.gauge {
  padding: 14px 20px 18px;
  border-radius: 16px;
  background: rgb(10 12 20 / 0.78);
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.35);
  color: #f2f4f8;
  font-family: Georgia, 'Times New Roman', serif;
}

.heading {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 16px;
  margin-bottom: 10px;
  font-size: calc(30px * var(--text-scale, 1));
}

.label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.numbers {
  flex: none;
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}

.track {
  height: 14px;
  border-radius: 7px;
  overflow: hidden;
  background: rgb(255 255 255 / 0.14);
}

.fill {
  height: 100%;
  transform-origin: left;
  transition: transform 0.6s ease-out, background-color 0.6s;
}

.less-motion .fill {
  transition: none;
}
</style>
