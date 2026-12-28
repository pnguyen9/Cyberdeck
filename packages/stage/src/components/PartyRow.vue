<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import type { FoesPlace, PartyCard, PartyPlace } from '../player/partyCards'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import type { StageAnimation } from '../player/stageEffects'
import CardName from './CardName.vue'
import CardPortrait from './CardPortrait.vue'
import EnlargeButton from './EnlargeButton.vue'
import GaugeBar from './GaugeBar.vue'

/**
 * The party's cards, `[party]`, or the foes', `[foes]`, in a row where `place` puts it: over a framed view, along the
 * bottom edge of the stage or along its top; or the party's, beside a framed view, in a column on the `side` given.
 * Each card holds its character's picture, the frame and overlay laid on it, beside its name plate and the gauges
 * standing on it, small enough for the row to leave the characters on the stage in view. A name too long for two lines
 * shows whole as far as the card has room, over the picture and the name but never the gauges, on the card under the
 * pointer and the one highlighted. At a choice picked on its cards, those it offers take a click, and the one
 * highlighted, by the arrows or the pointer on the card or on its foe's picture, shows a rectangle, red on a foe and
 * green on a member, while the focus is not away on another button or the pointer is on it. The cards offered are one
 * stop of the keyboard focus, the highlighted one standing for them all: the arrows move between them.
 */
withDefaults(defineProps<{
    cards: readonly PartyCard[]
    place: PartyPlace | FoesPlace
    /** How far below its place along the top the row stands: the foes' stand under the party's there. */
    above?: number
    /** Beside a framed view, the column's side. */
    side?: 'left' | 'right' | null
    /** The cards a choice is picked on, by key, the one highlighted, and whether its rectangle shows. */
    targetKeys?: readonly string[]
    highlightedKey?: string | null
    isHighlightShown?: boolean
    /** The name of the row of cards picked on, for screen readers. */
    targetsLabel?: string
    /** Told to screen readers as it changes, such as the foes present. */
    announcement?: string
}>(), { above: 0, side: null, targetKeys: () => [], highlightedKey: null, isHighlightShown: false, targetsLabel: '', announcement: '' })
/**
 * `blur`: whether the focus went to another element; false when the page itself took it. `point`: the pointer came over
 * a card offered, by its key, or left it (null). `enlarge`: a card no choice offers was clicked, by its key.
 */
const emit = defineEmits<{
    pick: [key: string]
    point: [key: string | null]
    focus: []
    blur: [isToElement: boolean]
    enlarge: [key: string, event: MouseEvent]
}>()

const { elements } = usePlayerSurroundings()
/** The card under the pointer, by its key, whose name shows whole: the button taking the pick may cover the name. */
const hoveredKey = ref<string | null>(null)
const row = useTemplateRef<HTMLElement>('row')
/** Each card's element, by its key, for the shakes and flashes aimed at it. */
const cardElements = new Map<string, Element>()
/** Each card's button taking the pick, by its key, for the focus. */
const targetButtons = new Map<string, HTMLElement>()

function keep<Kept>(kept: Map<string, Kept>, key: string, element: unknown, isKind: (element: unknown) => element is Kept) {
    if (isKind(element)) {
        kept.set(key, element)
    } else {
        kept.delete(key)
    }
}

const isElement = (element: unknown): element is Element => element instanceof Element
const isHtmlElement = (element: unknown): element is HTMLElement => element instanceof HTMLElement

defineExpose({
    /** The row, which the layout measures to make room for it. */
    element: () => row.value ?? undefined,
    /** Plays a shake or a flash aimed at a card, by its key, when the row has it. */
    animate(key: string, animation: StageAnimation) {
        const element = cardElements.get(key)

        if (element !== undefined) {
            void elements.animate(element, animation)
        }
    },
    /** Gives the keyboard focus to a card offered, by its key, when the row has it. */
    focusCard(key: string) {
        targetButtons.get(key)?.focus({ preventScroll: true })
    },
    /** Where a card offered stands on the screen, by its key: null when the row has none. */
    cardBox: (key: string) => targetButtons.get(key)?.getBoundingClientRect() ?? null,
})
</script>

<template>
    <ul
        ref="row"
        class="party"
        :class="[place, side]"
        :style="{ '--row-above': `${above}px` }"
        :aria-label="targetKeys.length > 0 ? targetsLabel : undefined"
    >
        <li
            v-for="card in cards"
            :key="card.key"
            :ref="element => keep(cardElements, card.key, element, isElement)"
            class="card"
            :class="{ targeted: isHighlightShown && card.key === highlightedKey }"
            @pointerenter="hoveredKey = card.key"
            @pointerleave="hoveredKey = null"
        >
            <button
                v-if="targetKeys.includes(card.key)"
                :ref="element => keep(targetButtons, card.key, element, isHtmlElement)"
                class="target"
                :tabindex="card.key === highlightedKey ? 0 : -1"
                :aria-label="card.name"
                :aria-current="card.key === highlightedKey ? 'true' : undefined"
                @click.stop="emit('pick', card.key)"
                @pointerenter="emit('point', card.key)"
                @pointerleave="emit('point', null)"
                @focus="emit('focus')"
                @blur="emit('blur', $event.relatedTarget !== null)"
            />
            <EnlargeButton
                v-else
                @enlarge="emit('enlarge', card.key, $event)"
            />
            <CardPortrait :card="card" />
            <div class="details">
                <CardName
                    class="plate"
                    :name="card.name"
                    :is-whole="card.key === hoveredKey || (isHighlightShown && card.key === highlightedKey)"
                />
                <GaugeBar
                    v-for="gauge in card.gauges"
                    :key="gauge.counterId"
                    class="card-gauge"
                    :gauge="gauge"
                />
            </div>
        </li>
        <li
            class="announcement"
            aria-live="polite"
        >
            {{ announcement }}
        </li>
    </ul>
</template>

<style scoped>
/* Centred, at most as wide as the text box, its cards sharing the width. */
.party {
  position: absolute;
  /* Its close-up buttons stay under what is drawn over the cards. */
  isolation: isolate;
  left: 50%;
  display: flex;
  justify-content: center;
  gap: 16px;
  width: var(--box-width);
  margin: 0;
  padding: 0;
  list-style: none;
  transform: translateX(-50%);
  pointer-events: none;
}

/* Along the bottom edge, under the text box and the menu, which stand above it. */
.bottom {
  bottom: 16px;
}

/* Along the top edge, the gauges standing under it; the foes' row under the party's there. */
.top {
  top: calc(16px + var(--row-above, 0px));
}

/* Along the top of a walk's or a street's view, inside its frame. */
.overView {
  top: calc(var(--view-top) + 12px);
  left: calc(var(--view-left) + 12px);
  width: calc(var(--view-width) - 24px);
  transform: none;
}

/*
 * Beside a walk's or a street's view, a column of cards on either side, both starting at the same height, under the
 * band that holds what stands in the top corners (gauges, the corner map); the movement buttons stand under the right one.
 * The cards of a column are as tall as its tallest, a name on two lines included, and as wide as the column, which is
 * drawn smaller, from its top outer corner, when the room above the menu asks for it.
 */
.beside {
  top: var(--column-cards-top);
  left: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-auto-rows: 1fr;
  align-content: start;
  width: var(--column-width);
  transform: none;
  scale: var(--column-scale, 1);
  --text-scale: var(--column-text-scale, 1);
}

.beside.left {
  left: var(--column-side);
  transform-origin: 0 0;
}

.beside.right {
  right: var(--column-side);
  transform-origin: 100% 0;
}

/* A name shown whole spans the card inside its padding, over the picture. */
.card {
  --card-name-left: 8px;
  --card-name-right: 12px;
  /* Over the card's own border. */
  --enlarge-inset: -3px;

  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 0 1 320px;
  min-width: 0;
  padding: 8px 12px 8px 8px;
  border: 3px solid rgb(158 234 255 / 0.55);
  border-radius: 12px;
  background: rgb(8 10 16 / 0.88);
  box-shadow: 0 8px 20px rgb(0 0 0 / 0.5);
  color: #f2f4f8;
}

/*
 * The card a choice on cards highlights: on a foe, a red rectangle around it, as around the foe's picture on the stage;
 * on a member of the party, picked for gear or a heal, a green one, apart from the gold of a frame.
 */
.card.targeted {
  outline: 5px solid #6fdc8c;
  outline-offset: 3px;
}

.foes .card.targeted {
  outline-color: #ff3b3b;
}

/* The whole card takes the click that picks it. */
.target {
  position: absolute;
  inset: 0;
  z-index: 1;
  border: none;
  border-radius: inherit;
  background: none;
  cursor: pointer;
  pointer-events: auto;
}

.target:focus-visible {
  outline: 3px solid #9eeaff;
}

/* Heard, not seen. */
.announcement {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* On a narrow card, the picture gives up some of its width with the name and the gauges. */
.portrait {
  flex: 0 1 84px;
  min-width: 44px;
  height: 84px;
  border-radius: 8px;
  --initial-size: 52px;
}

.details {
  display: flex;
  flex: 1 1 120px;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.plate {
  margin: 0;
  font: 600 calc(24px * var(--text-scale, 1))/1.2 Gelasio, Georgia, serif;
}

.card-gauge {
  padding: 0;
  border-radius: 0;
  background: none;
  box-shadow: none;
}

.card-gauge :deep(.heading) {
  margin-bottom: 4px;
  font-size: calc(20px * var(--text-scale, 1));
}

/* One line, for as many gauges as a card holds: the close-up shows a label cut short whole. */
.card-gauge :deep(.label) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-gauge :deep(.heading) {
  flex-wrap: nowrap;
}

.card-gauge :deep(.track) {
  height: 8px;
}
</style>
