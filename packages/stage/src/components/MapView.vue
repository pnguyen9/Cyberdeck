<script setup lang="ts">
import type { MapNode, PlayableStory, ProgressData, SaveData } from '@cyberdeck/core'
import { useTemplateRef } from 'vue'
import { useKeyboardLayout } from '../input/keyboardLayout'
import { useLocale, useMessages } from '../i18n/locale'
import { mapMessages } from '../i18n/mapMessages'
import { describeInput, isPlainKeyPress, type InputBinding } from '../input/bindings'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import { useSystemLessMotion } from '../settings/lessMotion'
import { useMediaQueries } from '../app/mediaQuery'
import { useSystemFacts } from '../app/system'
import { useDialogFocus } from '../app/useDialogFocus'
import { useScrollEdges } from '../app/useScrollEdges'
import { CARD_WIDTH, cardHeight, type MapSide } from '../map/mapLayout'
import { useMapLabels } from '../map/useMapLabels'
import { useMapView } from '../map/useMapView'
import { createBrowserMapScreen } from '../platform/browserMapScreen'
import MapCurves from './MapCurves.vue'
import MapHeader from './MapHeader.vue'
import MapPointCard from './MapPointCard.vue'

/**
 * - `ignoresLocks`: an author testing the story plays from any point, `[no going back]` or not.
 * - `everyPath`: the map explored from the story for its author, whole or in part, in place of the
 *   paths played. Its points tell all their values.
 * - `switchLabel`: a button to show the other map.
 */
/** `closeInputs`: the player's inputs for the map, which close it as they open it. */
const props = defineProps<{
    story: PlayableStory
    progress: ProgressData
    closeLabel: string
    ignoresLocks?: boolean
    everyPath?: { isWhole: boolean } | null
    switchLabel?: string
    closeInputs?: readonly InputBinding[]
    showsKeys?: boolean
}>()
const emit = defineEmits<{ play: [save: SaveData]; close: []; switch: [] }>()
const text = useMessages(mapMessages)
const locale = useLocale()
const keyboardLayout = useKeyboardLayout()

const screen = useTemplateRef<HTMLElement>('screen')
const scroller = useTemplateRef<HTMLElement>('scroller')
const cardElements = useTemplateRef<HTMLElement[]>('cardElements')
const cardElement = (key: string | null) => cardElements.value?.find(card => card.dataset.key === key)

/** Where there is more map beyond the edges of the view, and how much room the scrollbars take there. */
const edges = useScrollEdges(scroller, useTemplateRef<HTMLElement>('mapContent'))
const { scrollbarRight, scrollbarBottom, measure: measureScroll } = edges
const moreAt: Record<MapSide, { value: boolean }> = { left: edges.moreLeft, right: edges.moreRight, up: edges.moreUp, down: edges.moreDown }

const systemLessMotion = useSystemLessMotion(useMediaQueries())
const mapView = useMapView({
    story: () => props.story,
    progress: () => props.progress,
    ignoresLocks: () => props.ignoresLocks,
    isEveryPath: () => props.everyPath != null,
    closeInputs: () => props.closeInputs ?? [],
    hasMoreAt: side => moreAt[side].value,
    lessMotion: () => systemLessMotion.value,
    clock: usePlayerSurroundings().clock,
    screen: createBrowserMapScreen({ screen: () => screen.value, scroller: () => scroller.value, card: cardElement }),
    play: save => emit('play', save),
    close: () => emit('close'),
})
const {
    map,
    layout,
    values,
    valuesShownOf,
    highlightedCurves,
    curveLabels,
    tabIndexOf,
    toggleValues,
    hideValues,
    highlightOption,
    clearHighlight,
    chooseCard,
    focusCardShown,
    turnPage,
    forgetTurn,
} = mapView
const { mapName, endingsLine, keys, strips, cards } = useMapLabels({
    view: mapView,
    text: () => text.value,
    keyName: code => describeInput({ type: 'key', code }, locale.value, keyboardLayout.value),
    isEveryPath: () => props.everyPath != null,
    isMac: useSystemFacts().operatingSystem === 'mac',
})

/**
 * The map opens with the focus on the card reached last, scrolled into view. With no card, the focus
 * is on the screen, where Escape closes it.
 */
useDialogFocus(() => {
    mapView.revealTabStop()
    return cardElement(mapView.tabStop.value) ?? screen.value
})

function onCardKeydown(event: KeyboardEvent, node: MapNode) {
    const use = mapView.pressCardKey(node, {
        code: event.code,
        isCtrl: event.ctrlKey || event.metaKey,
        isAltOrShift: event.altKey || event.shiftKey,
        isOnCard: event.target === event.currentTarget,
    })

    if (use !== 'unused') {
        event.preventDefault()
    }

    if (use === 'kept') {
        event.stopPropagation()
    }
}

function onScreenKeydown(event: KeyboardEvent) {
    const press = { code: event.code, isRepeat: event.repeat, isPlain: isPlainKeyPress(event), isTaken: event.defaultPrevented }

    if (mapView.pressScreenKey(press)) {
        event.preventDefault()
    }
}
</script>

<template>
    <div
        ref="screen"
        class="map-screen"
        tabindex="-1"
        @keydown="onScreenKeydown"
    >
        <MapHeader
            :story-name="story.project.name"
            :map-name="mapName"
            :endings-line="endingsLine"
            :close-label="closeLabel"
            :switch-label="switchLabel"
            :shows-keys="showsKeys"
            :keys="keys"
            :has-cards="map.nodes.length > 0"
            @close="emit('close')"
            @switch="emit('switch')"
        />
        <p
            v-if="everyPath != null && !everyPath.isWhole"
            class="partly"
        >{{ text.partly }}</p>

        <p
            v-if="map.nodes.length === 0"
            class="empty"
        >{{ text.nothingExplored }}</p>
        <div
            v-else
            class="map-area"
            :style="{ '--scrollbar-right': `${scrollbarRight}px`, '--scrollbar-bottom': `${scrollbarBottom}px` }"
        >
            <div
                ref="scroller"
                class="map-scroll"
                role="region"
                :aria-label="mapName"
                aria-describedby="map-keys"
                @scroll="measureScroll"
                @wheel.passive="forgetTurn"
                @pointerdown="forgetTurn"
            >
                <div
                    ref="mapContent"
                    class="map"
                    :style="{ width: `${layout.width}px`, height: `${layout.height}px` }"
                >
                    <MapCurves
                        :layout="layout"
                        :highlighted-curves="highlightedCurves"
                        :labels="curveLabels"
                    />
                    <section
                        v-for="card in cards"
                        ref="cardElements"
                        :key="card.node.key"
                        class="node"
                        :class="card.type"
                        :data-key="card.node.key"
                        role="group"
                        :tabindex="tabIndexOf(card.node)"
                        :aria-label="card.label"
                        :title="values.get(card.node.key)"
                        :style="{
                            left: `${layout.positions.get(card.node.key)?.x}px`,
                            top: `${layout.positions.get(card.node.key)?.y}px`,
                            width: `${CARD_WIDTH}px`,
                            height: `${cardHeight(card.node)}px`,
                        }"
                        @focusin="chooseCard(card.node.key)"
                        @focus="focusCardShown(card.node.key)"
                        @blur="focusCardShown(null)"
                        @keydown="onCardKeydown($event, card.node)"
                    >
                        <MapPointCard
                            v-if="card.type === 'point'"
                            :card="card"
                            :tab-index="tabIndexOf(card.node)"
                            :values="values.get(card.node.key)"
                            :is-values-shown="valuesShownOf === card.node.key"
                            @play="emit('play', $event)"
                            @toggle-values="toggleValues(card.node.key)"
                            @hide-values="hideValues"
                            @highlight="highlightOption(card.node.key, $event)"
                            @clear-highlight="clearHighlight"
                        />
                        <p
                            v-else
                            class="ending"
                        >{{ card.ending }}</p>
                    </section>
                </div>
            </div>
            <!-- Pressing a strip leaves the focus on the map, where its keys work: a strip goes once its edge is reached. -->
            <button
                v-for="strip in strips"
                :key="strip.side"
                class="page-strip"
                :class="strip.side"
                :aria-label="strip.label"
                :title="strip.title"
                tabindex="-1"
                @mousedown.prevent
                @click="turnPage(strip.side)"
            >
                {{ strip.arrow }}
            </button>
        </div>
    </div>
</template>

<style scoped>
.map-screen {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: #0b0d12;
  font: 16px/1.4 system-ui, sans-serif;
  color: #e6e9ef;
  /* The map keeps the player's colours, whatever the application's look: its scrollbars stay dark. */
  color-scheme: dark;
}

/* Focused only to hear Escape when no card has the focus: nothing to show. */
.map-screen:focus {
  outline: none;
}

.partly {
  margin: 0 32px 8px;
  color: #a3acbb;
  font-size: 15px;
}

.empty {
  padding: 24px;
  color: #7b8597;
}

.map-area {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
}

.map-scroll {
  flex: 1;
  min-width: 0;
  overflow: auto;
}

.node:focus-visible {
  outline: 2px solid #9eeaff;
  outline-offset: 2px;
}

.page-strip {
  position: absolute;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  background: rgb(11 13 18 / 0.75);
  font: 22px/1 system-ui, sans-serif;
  color: #7b8597;
  cursor: pointer;
}

.page-strip:hover {
  background: #0e2a36;
  color: #9eeaff;
}

.page-strip.left,
.page-strip.right {
  top: 0;
  bottom: var(--scrollbar-bottom);
  width: 24px;
}

.page-strip.left {
  left: 0;
  border-right: 1px solid #2c3442;
}

.page-strip.right {
  right: var(--scrollbar-right);
  border-left: 1px solid #2c3442;
}

.page-strip.up,
.page-strip.down {
  right: calc(var(--scrollbar-right) + 24px);
  left: 24px;
  height: 24px;
  /* ˄ and ˅ are drawn smaller than ‹ and ›. */
  font-size: 32px;
  line-height: 1.6;
}

.page-strip.up {
  top: 0;
  border-bottom: 1px solid #2c3442;
}

.page-strip.down {
  bottom: var(--scrollbar-bottom);
  border-top: 1px solid #2c3442;
}

.map {
  position: relative;
}

.node {
  position: absolute;
  /* A card brought into view by the keyboard stays clear of the strips at the edges. */
  scroll-margin: 32px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  padding: 10px 14px 0;
  border: 1px solid #2c3442;
  border-radius: 8px;
  background: #11151d;
}

.node.end {
  justify-content: center;
  padding-bottom: 10px;
  border-color: #9eeaff;
}

.ending {
  margin: 0;
  font-weight: 600;
  text-align: center;
}
</style>
