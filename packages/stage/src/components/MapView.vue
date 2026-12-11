<script setup lang="ts">
import type { MapNode, PlayableStory, ProgressData, SaveData } from '@cyberdeck/core'
import { computed, useTemplateRef } from 'vue'
import { useKeyboardLayout } from '../input/keyboardLayout'
import { useLocale, useMessages } from '../i18n/locale'
import { mapMessages } from '../i18n/mapMessages'
import { describeInput, isPlainKeyPress, type InputBinding } from '../input/bindings'
import { useKeyName } from '../input/useKeyName'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import { useSystemLessMotion } from '../settings/lessMotion'
import { useMediaQueries } from '../app/mediaQuery'
import { useSystemFacts } from '../app/system'
import { useDialogFocus } from '../app/useDialogFocus'
import { useScrollEdges } from '../app/useScrollEdges'
import { CARD_PADDING_TOP, CARD_WIDTH, HEADER_HEIGHT, cardHeight, type MapSide } from '../map/mapLayout'
import { useMapView } from '../map/useMapView'
import { createBrowserMapScreen } from '../platform/browserMapScreen'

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
const cards = useTemplateRef<HTMLElement[]>('cards')
const cardElement = (key: string | null) => cards.value?.find(card => card.dataset.key === key)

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
    canPlayFrom,
    isHighlighted,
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

/**
 * The map opens with the focus on the card reached last, scrolled into view. With no card, the focus
 * is on the screen, where Escape closes it.
 */
useDialogFocus(() => {
    mapView.revealTabStop()
    return cardElement(mapView.tabStop.value) ?? screen.value
})

const describeKey = (code: string) => describeInput({ type: 'key', code }, locale.value, keyboardLayout.value)
const keysHint = computed(() => ({
    arrows: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map(describeKey),
    ends: ['Home', 'End'].map(describeKey),
}))
const playKey = useKeyName('Enter')
const escapeKey = useKeyName('Escape')
/** Ctrl (⌘ on a Mac, where the map takes either) with an arrow turns a page: the hint names the one the keyboard has. */
const ctrlName = useSystemFacts().operatingSystem === 'mac' ? '⌘' : 'Ctrl'

const STRIP_ARROWS: Readonly<Record<MapSide, string>> = { left: '‹', right: '›', up: '˄', down: '˅' }
/** A strip at each edge beyond which there is more map. */
const strips = computed(() => {
    const [left, right, up, down] = keysHint.value.arrows
    const labels = { left: text.value.pageLeft, right: text.value.pageRight, up: text.value.pageUp, down: text.value.pageDown }
    const keys = { left, right, up, down }

    return mapView.pageSides.value.map(side => ({
        side,
        arrow: STRIP_ARROWS[side],
        label: labels[side],
        title: text.value.pageStrip(labels[side], ctrlName, keys[side] ?? ''),
    }))
})

/**
 * A card's name for a screen reader: its chapter and decision, and whether Enter plays from it. For
 * an end, its name.
 */
function cardLabel(node: MapNode): string {
    if (node.type === 'end') {
        return node.endingName ?? text.value.theEnd
    }
    return text.value.pointCard(
        node.chapterTitle ?? text.value.untitledChapter,
        node.decisionName,
        canPlayFrom(node.point.save) ? playKey.value : null,
    )
}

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
        <header class="map-header">
            <button
                class="close-button"
                @click="emit('close')"
            >← {{ closeLabel }} <kbd v-if="showsKeys">{{ escapeKey }}</kbd></button>
            <h1>{{ story.project.name }} <span class="subtitle">{{ everyPath != null ? text.everyPath : text.routesExplored }}</span></h1>
            <p
                v-if="map.endingsTotal > 0"
                class="endings"
            >{{ text.endingsReached(map.endingsReached, map.endingsTotal) }}</p>
            <button
                v-if="switchLabel !== undefined"
                class="close-button switch-button"
                @click="emit('switch')"
            >{{ switchLabel }}</button>
            <p
                v-if="map.nodes.length > 0"
                id="map-keys"
                class="keys-hint"
            >
                <kbd
                    v-for="arrow in keysHint.arrows"
                    :key="arrow"
                >{{ arrow }}</kbd> {{ text.fromCardToCard }} ·
                <kbd>{{ ctrlName }}</kbd> + <kbd
                    v-for="arrow in keysHint.arrows"
                    :key="arrow"
                >{{ arrow }}</kbd> {{ text.turnPage }} ·
                <kbd
                    v-for="end in keysHint.ends"
                    :key="end"
                >{{ end }}</kbd> {{ text.startOrLastColumn }}
            </p>
        </header>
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
                :aria-label="everyPath != null ? text.everyPath : text.routesExplored"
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
                        <template
                            v-for="curve in layout.curves"
                            :key="`${curve.key}/label`"
                        >
                            <text
                                v-if="curve.label !== null"
                                class="line-label"
                                :class="{ highlighted: isHighlighted(curve) }"
                                :x="curve.label.x"
                                :y="curve.label.y"
                            >{{ curve.label.text }}</text>
                        </template>
                    </svg>
                    <section
                        v-for="node in map.nodes"
                        ref="cards"
                        :key="node.key"
                        class="node"
                        :class="node.type"
                        :data-key="node.key"
                        role="group"
                        :tabindex="tabIndexOf(node)"
                        :aria-label="cardLabel(node)"
                        :title="values.get(node.key)"
                        :style="{
                            left: `${layout.positions.get(node.key)?.x}px`,
                            top: `${layout.positions.get(node.key)?.y}px`,
                            width: `${CARD_WIDTH}px`,
                            height: `${cardHeight(node)}px`,
                        }"
                        @focusin="chooseCard(node.key)"
                        @focus="focusCardShown(node.key)"
                        @blur="focusCardShown(null)"
                        @keydown="onCardKeydown($event, node)"
                    >
                        <template v-if="node.type === 'point'">
                            <div
                                class="point-header"
                                :style="{ height: `${HEADER_HEIGHT - CARD_PADDING_TOP}px` }"
                            >
                                <p class="chapter">{{ node.chapterTitle ?? text.untitledChapter }}</p>
                                <h2>{{ node.decisionName }}</h2>
                            </div>
                            <p
                                v-if="valuesShownOf === node.key"
                                :id="`map-values-${node.key}`"
                                class="values"
                                :style="{ top: `${HEADER_HEIGHT}px` }"
                                @click="hideValues"
                            >{{ values.get(node.key) }}</p>
                            <ul class="options">
                                <li
                                    v-for="option in node.options"
                                    :key="option.optionId"
                                    :class="{ untried: !option.isTaken }"
                                    @mouseenter="highlightOption(node.key, option.optionId)"
                                    @mouseleave="clearHighlight"
                                >
                                    <button
                                        v-if="option.offeredIn !== null && canPlayFrom(option.offeredIn)"
                                        class="option-play"
                                        :tabindex="tabIndexOf(node)"
                                        :title="text.playOption(option.text)"
                                        :aria-label="text.playOption(option.text)"
                                        @focus="highlightOption(node.key, option.optionId)"
                                        @blur="clearHighlight"
                                        @click="emit('play', option.offeredIn)"
                                    >
                                        ▶
                                    </button>
                                    <span v-else>{{ option.isTaken ? '›' : '?' }}</span> {{ option.text }}
                                </li>
                            </ul>
                            <!-- After the options, in the order Tab goes through a card's buttons; drawn in its corner all the same. -->
                            <button
                                v-if="values.get(node.key) !== undefined"
                                class="values-button"
                                :tabindex="tabIndexOf(node)"
                                :aria-label="text.showValues"
                                :aria-expanded="valuesShownOf === node.key"
                                :aria-controls="`map-values-${node.key}`"
                                @click="toggleValues(node.key)"
                            >
                                i
                            </button>
                            <button
                                v-if="canPlayFrom(node.point.save)"
                                class="play-button"
                                :tabindex="tabIndexOf(node)"
                                @click="emit('play', node.point.save)"
                            >{{ text.playFromHere }}</button>
                            <p
                                v-else
                                class="forward-only"
                            >{{ text.forwardOnly }}</p>
                        </template>
                        <p
                            v-else
                            class="ending"
                        >{{ node.endingName === null ? text.theEnd : text.namedEnding(node.endingName) }}</p>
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

.map-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px 24px;
  padding: 16px 24px;
  border-bottom: 1px solid #2c3442;
}

.map-header h1 {
  margin: 0;
  font-size: 22px;
  color: #9eeaff;
}

.subtitle {
  font-weight: 400;
  color: #7b8597;
}

.partly {
  margin: 0 32px 8px;
  color: #a3acbb;
  font-size: 15px;
}

.endings {
  margin: 0;
  color: #a3acbb;
}

.close-button {
  padding: 6px 12px;
  border: 1px solid #2c3442;
  border-radius: 6px;
  background: #11151d;
  font: inherit;
  color: #e6e9ef;
  cursor: pointer;
}

.close-button kbd {
  margin-left: 6px;
  font: inherit;
  opacity: 0.6;
}

.empty {
  padding: 24px;
  color: #7b8597;
}

.keys-hint {
  margin: 0 0 0 auto;
  font-size: 14px;
  color: #7b8597;
}

.keys-hint kbd {
  padding: 0 5px;
  border: 1px solid #2c3442;
  border-radius: 4px;
  font: inherit;
  color: #a3acbb;
}

.keys-hint kbd + kbd {
  margin-left: 3px;
}

/* No keyboard to turn pages with on a touch screen: the strips and the scrollbars are there. */
@media (hover: none) and (pointer: coarse) {
  .keys-hint {
    display: none;
  }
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

.chapter {
  margin: 0;
  font-size: 12px;
  color: #7b8597;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.node h2 {
  margin: 0;
  font-size: 16px;
}

.options {
  flex: 1;
  margin: 0;
  padding: 0;
  list-style: none;
}

.options li {
  height: 26px;
  line-height: 26px;
  overflow: hidden;
  font-size: 14px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.options span {
  display: inline-block;
  width: 1em;
  color: #9eeaff;
}

.option-play {
  width: 1.2em;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  color: #9eeaff;
  cursor: pointer;
}

.option-play:hover,
.option-play:focus-visible {
  color: #fff;
}

.options li.untried {
  color: #7b8597;
}

.options li.untried span {
  color: #7b8597;
}

.forward-only {
  margin: 0;
  font: italic 14px/1.3 system-ui, sans-serif;
  color: #8a94a6;
}

.play-button {
  align-self: flex-start;
  margin-bottom: 12px;
  padding: 4px 12px;
  border: 1px solid #9eeaff;
  border-radius: 6px;
  background: #0e2a36;
  font: inherit;
  font-size: 14px;
  color: #9eeaff;
  cursor: pointer;
}

.values-button {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid #3e6f80;
  border-radius: 50%;
  background: #0e2a36;
  font: italic 600 15px/1 Gelasio, Georgia, serif;
  color: #9eeaff;
  cursor: pointer;
}

.values-button:hover,
.values-button:focus-visible,
.values-button[aria-expanded='true'] {
  border-color: #9eeaff;
}

.point-header {
  padding-right: 30px;
}

.values {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1;
  margin: 0;
  padding: 8px 14px;
  overflow: auto;
  border-radius: 0 0 8px 8px;
  background: #0e2a36;
  font-size: 14px;
  white-space: pre-line;
}

.ending {
  margin: 0;
  font-weight: 600;
  text-align: center;
}
</style>
