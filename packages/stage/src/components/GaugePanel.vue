<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { GAUGE_PLACES, type GaugeColor, type GaugePlace, type ShownGauge } from '@cyberdeck/core'
import { useObservedSize } from '../app/observedSize'
import { useMessages } from '../i18n/locale'
import { GAUGE_INSET, type GaugeStackSizes } from '../player/gaugeLayout'
import { playerMessages } from '../i18n/playerMessages'

/**
 * Counters shown as bars, `[gauge]`, in the corners of the stage: each bar slides to what its counter
 * holds as the story changes it, at once for players who ask for less motion. Without a colour of its
 * own, a bar goes from green to gold to red as it empties, as health does.
 */
const props = defineProps<{ gauges: readonly ShownGauge[]; lessMotion: boolean }>()
/**
 * The size of each stack shown, whenever one changes: where a stack stands follows the menu, which
 * the view knows, so that a grid keeps clear of the stacks.
 */
const emit = defineEmits<{ sizes: [sizes: GaugeStackSizes] }>()

/** The insets the styles place the stacks with. */
const insetStyle = {
    '--gauge-top': `${String(GAUGE_INSET.top)}px`,
    '--gauge-side': `${String(GAUGE_INSET.side)}px`,
    '--gauge-above-menu': `${String(GAUGE_INSET.aboveMenu)}px`,
}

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

    return shown.map(corner => ({
        ...corner,
        sharesSide: shown.some(other => other !== corner && sideOf(other.place) === sideOf(corner.place)),
    }))
})

/** The stack drawn in each corner, null while its corner shows none, measured as it grows or shrinks. */
const stacks = GAUGE_PLACES.map(place => {
    const element = shallowRef<HTMLElement | null>(null)

    return { place, element, size: useObservedSize(element) }
})
const stackSizes = computed(() => {
    const sizes: GaugeStackSizes = {}

    for (const { place, size } of stacks) {
        if (size.value !== null) {
            sizes[place] = { width: size.value.width, height: size.value.height }
        }
    }
    return sizes
})

watch(stackSizes, sizes => emit('sizes', sizes))

function keepCorner(place: GaugePlace, element: unknown) {
    const stack = stacks.find(candidate => candidate.place === place)

    if (stack !== undefined) {
        stack.element.value = element instanceof HTMLElement ? element : null
    }
}
</script>

<template>
    <div
        class="gauges"
        :class="{ 'less-motion': lessMotion }"
        :style="insetStyle"
    >
        <div
            v-for="corner in corners"
            :key="corner.place"
            :ref="element => keepCorner(corner.place, element)"
            class="corner"
            :class="[corner.place.replace(' ', '-'), { 'shares-side': corner.sharesSide }]"
        >
            <div
                v-for="gauge in corner.gauges"
                :key="gauge.counterId"
                class="gauge"
                role="meter"
                :aria-label="gauge.label"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-valuenow="Math.round(gauge.share * 100)"
                :aria-valuetext="gauge.numbers === null
                    ? text.gaugePercent(Math.round(gauge.share * 100))
                    : text.gaugeNumbers(gauge.numbers.held, gauge.numbers.maximum)"
            >
                <div class="heading">
                    <span class="label">{{ gauge.label }}</span>
                    <span
                        v-if="gauge.numbers !== null"
                        class="numbers"
                    >{{ gauge.numbers.held }} / {{ gauge.numbers.maximum }}</span>
                </div>
                <div class="track">
                    <div
                        class="fill"
                        :style="{ transform: `scaleX(${gauge.share})`, background: colorOf(gauge) }"
                    />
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
  top: var(--gauge-top);
  left: var(--gauge-side);
}

.top-right {
  top: var(--gauge-top);
  right: var(--gauge-side);
}

/*
 * Two stacks on one side share the height between the top and the menu, half each, so that they never
 * overlap however large the interface is drawn: the gauges beyond a stack's half are cut off. The
 * shadows show past the cut, which each half leaves room for.
 */
.shares-side {
  max-height: calc((100% - var(--gauge-top) - var(--menu-top) - var(--gauge-above-menu) - 14px) / 2 - 24px);
  overflow: clip;
  overflow-clip-margin: 24px;
}

/* Above the row of buttons over the text box, which rises with a larger text. */
.bottom-left {
  bottom: calc(var(--menu-top) + var(--gauge-above-menu));
  left: var(--gauge-side);
}

.bottom-right {
  bottom: calc(var(--menu-top) + var(--gauge-above-menu));
  right: var(--gauge-side);
}

.gauge {
  padding: 14px 20px 18px;
  border-radius: 16px;
  background: rgb(10 12 20 / 0.78);
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.35);
  color: #f2f4f8;
  font-family: Gelasio, Georgia, 'Times New Roman', serif;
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
