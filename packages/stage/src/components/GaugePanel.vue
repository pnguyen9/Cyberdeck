<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { GAUGE_PLACES, type GaugePlace, type ShownGauge } from '@cyberdeck/core'
import { useObservedSize } from '../app/observedSize'
import { GAUGE_INSET, gaugeCorners, type GaugeStackSizes } from '../player/gaugeLayout'
import { useStageMessages } from '../i18n/messages'
import EnlargeButton from './EnlargeButton.vue'
import GaugeBar from './GaugeBar.vue'

/**
 * Counters shown as bars, `[gauge]`, in the corners of the stage: each bar slides to what its counter
 * holds as the story changes it, at once for players who ask for less motion. Without a colour of its
 * own, a bar goes from green to gold to red as it empties, as health does. Beside a framed view, each stack stands
 * in the column on its side, as wide as the party's cards, the top ones in the band above them.
 */
const props = defineProps<{ gauges: readonly ShownGauge[]; lessMotion: boolean; isBesideView?: boolean }>()
/**
 * The size of each stack shown, whenever one changes: where a stack stands follows the menu, which
 * the view knows, so that a grid keeps clear of the stacks. `enlarge`: a gauge was clicked, by its counter.
 */
const emit = defineEmits<{ sizes: [sizes: GaugeStackSizes]; enlarge: [counterId: string, event: MouseEvent] }>()

/** The insets the styles place the stacks with. */
const insetStyle = {
    '--gauge-top': `${String(GAUGE_INSET.top)}px`,
    '--gauge-side': `${String(GAUGE_INSET.side)}px`,
    '--gauge-above-menu': `${String(GAUGE_INSET.aboveMenu)}px`,
}

const messages = useStageMessages()
const corners = computed(() => gaugeCorners(props.gauges, messages.value.player))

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
        :class="{ 'less-motion': lessMotion, 'beside-view': isBesideView }"
        :style="insetStyle"
    >
        <div
            v-for="corner in corners"
            :key="corner.place"
            :ref="element => keepCorner(corner.place, element)"
            class="corner"
            :class="[corner.cornerClass, { 'shares-side': corner.sharesSide }]"
        >
            <div
                v-for="gauge in corner.gauges"
                :key="gauge.counterId"
                class="block"
            >
                <GaugeBar :gauge="gauge" />
                <EnlargeButton @enlarge="emit('enlarge', gauge.counterId, $event)" />
            </div>
        </div>
    </div>
</template>

<style scoped>
.gauges {
  position: absolute;
  inset: 0;
  /* Its close-up buttons stay under what is drawn over the gauges. */
  isolation: isolate;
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

.block {
  position: relative;
  border-radius: 16px;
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

/* Under the party's row when it runs along the top edge; the left one under the leave button too. */
.top-left {
  top: max(var(--gauge-top) + var(--party-above, 0px), var(--leave-button-clearance, 0px));
  left: var(--gauge-side);
}

.top-right {
  top: calc(var(--gauge-top) + var(--party-above, 0px));
  right: var(--gauge-side);
}

/*
 * Two stacks on one side share the height between the top and the menu, half each, so that they never
 * overlap however large the interface is drawn: the gauges beyond a stack's half are cut off. The
 * shadows show past the cut, which each half leaves room for.
 */
.shares-side {
  max-height: calc((100% - var(--gauge-top) - var(--party-above, 0px) - var(--menu-top) - var(--gauge-above-menu) - 14px) / 2 - 24px);
  overflow: clip;
  overflow-clip-margin: 24px;
}

/* Beside a framed view, in the columns: as wide as the cards, the top stacks in the band above them. */
.beside-view .corner {
  width: var(--column-width);
  min-width: 0;
  max-width: none;
  box-sizing: border-box;
  scale: var(--column-scale, 1);
  --text-scale: var(--column-text-scale, 1);
}

/* A label's first two lines, so that a long one leaves the other blocks their size: the close-up shows it whole. */
.beside-view :deep(.label) {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

/* The left band starts under the leave button. */
.beside-view .top-left {
  top: var(--column-band-top-left);
  transform-origin: 0 0;
}

.beside-view .top-right {
  top: var(--column-band-top);
  transform-origin: 100% 0;
}

.beside-view .top-left,
.beside-view .bottom-left {
  left: var(--column-side);
}

.beside-view .top-right,
.beside-view .bottom-right {
  right: var(--column-side);
}

.beside-view .bottom-left {
  transform-origin: 0 100%;
}

/* Above the movement buttons too. */
.beside-view .bottom-right {
  bottom: var(--columns-bottom);
  transform-origin: 100% 100%;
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
</style>
