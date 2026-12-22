<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useDialogFocus } from '../app/useDialogFocus'
import { applyKeyUse } from '../input/keyUse'
import type { GaugeRow } from '../player/gaugeLayout'
import type { PartyCard } from '../player/partyCards'
import { usePartyOrder } from '../player/usePartyOrder'
import { useStageMessages } from '../i18n/messages'
import CardName from './CardName.vue'
import CardPortrait from './CardPortrait.vue'
import GaugeBar from './GaugeBar.vue'
import OverlayPanel from './OverlayPanel.vue'

/**
 * The party checked: its cards over the whole screen, larger than beside the view, each with every gauge shown on it,
 * under the gauges of the whole party, `on the party`, until the player closes them. Opened by the Party button during
 * a walk, its key, or `[check party]`. A card dragged onto another takes its place; with the keyboard, Enter lifts the
 * card focused, the arrows move it the way the cards stand and Enter sets it down.
 *
 * `showsKeys`: the close button shows its key, as the player's settings ask.
 */
const props = defineProps<{ cards: readonly PartyCard[]; gauges: readonly GaugeRow[]; showsKeys?: boolean }>()
/** `reorder`: the party in the order the player set, by character. */
const emit = defineEmits<{ close: []; reorder: [characterIds: readonly string[]] }>()
const messages = useStageMessages()
const list = useTemplateRef<HTMLElement>('list')
/** Each card's handle, by its key, for the keyboard focus. */
const handles = new Map<string, HTMLElement>()

function keepHandle(key: string, element: unknown) {
    if (element instanceof HTMLElement) {
        handles.set(key, element)
    } else {
        handles.delete(key)
    }
}

const order = usePartyOrder({
    cards: () => props.cards,
    reorder: characterIds => emit('reorder', characterIds),
    focusCard: key => handles.get(key)?.focus(),
    cardBoxes: () => props.cards.map(card => handles.get(card.key)?.getBoundingClientRect() ?? null),
    messages: () => messages.value.player,
})
const { focusedKey, liftedKey, dropKey, announcement } = order

useDialogFocus(() => list.value)
</script>

<template>
    <OverlayPanel
        class="party-panel"
        :title="messages.player.party"
        title-id="party-title"
        :shows-keys="showsKeys"
        @close="emit('close')"
    >
        <p
            v-if="cards.length > 1"
            id="party-order-hint"
            class="hint"
        >
            {{ messages.player.partyOrderHint }}
        </p>
        <div
            v-if="gauges.length > 0"
            class="party-gauges"
        >
            <GaugeBar
                v-for="gauge in gauges"
                :key="gauge.counterId"
                class="party-gauge"
                :gauge="gauge"
            />
        </div>
        <div class="cards-room">
            <ul
                ref="list"
                class="cards panel-focus"
                tabindex="0"
                aria-labelledby="party-title"
                :aria-describedby="cards.length > 1 ? 'party-order-hint' : undefined"
                @keydown="(event: KeyboardEvent) => applyKeyUse(event, order.pressKey({ key: event.key, isRepeat: event.repeat }))"
            >
                <li
                    v-for="card in cards"
                    :key="card.key"
                    class="card"
                    :class="{ lifted: card.key === liftedKey, 'drop-place': card.key === dropKey }"
                    :draggable="cards.length > 1"
                    @dragstart="(event: DragEvent) => order.dragStart(card.key, event.dataTransfer)"
                    @dragover.prevent="order.dragOver(card.key)"
                    @drop.prevent="order.drop(card.key)"
                    @dragend="order.dragEnd()"
                >
                    <div
                        v-if="cards.length > 1"
                        :ref="element => keepHandle(card.key, element)"
                        class="handle"
                        role="button"
                        :tabindex="card.key === (focusedKey ?? cards[0]?.key) ? 0 : -1"
                        :aria-label="card.name"
                        :aria-pressed="card.key === liftedKey"
                        @focus="order.onCardFocus(card.key)"
                    />
                    <CardPortrait :card="card" />
                    <CardName
                        class="plate"
                        tag="h3"
                        :name="card.name"
                    />
                    <GaugeBar
                        v-for="gauge in card.gauges"
                        :key="gauge.counterId"
                        class="card-gauge"
                        :gauge="gauge"
                    />
                </li>
                <li
                    class="announcement"
                    aria-live="polite"
                >
                    {{ announcement }}
                </li>
            </ul>
        </div>
    </OverlayPanel>
</template>

<style scoped>
/* In the same box as the log and the dungeon map, under the leave button over the stage's corner. */
.party-panel {
  --overlay-padding: 48px 160px;
  --overlay-background: rgb(5 7 12 / 0.94);
}

/* How to change the order, small under the heading. */
.hint {
  margin: -12px 0 16px;
  color: #c8d2e0;
  font-size: calc(26px * var(--text-scale, 1));
  text-align: center;
}

/* The gauges of the whole party, above its cards, as wide as two of them. */
.party-gauges {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(100%, 832px);
  margin: 0 auto 16px;
}

.party-gauge {
  padding: 12px 20px 14px;
}

.party-gauge :deep(.heading) {
  font-size: calc(26px * var(--text-scale, 1));
}

/*
 * The room the cards share, measured by the container query below: as tall as the overlay leaves under its header,
 * so the cards scale down to fit it.
 */
.cards-room {
  flex: 1;
  min-height: 0;
  container-type: size;
}

/*
 * Up to four cards on one line, each taking a quarter of the width and at most the whole height, as tall as the others
 * on its line; the list scrolls only when even their smallest pictures leave no room for the names and gauges.
 */
.cards {
  --per-line: 4;
  --lines: 1;
  --card-gap: 32px;

  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  align-items: stretch;
  justify-content: center;
  gap: var(--card-gap);
  height: 100%;
  margin: 0;
  padding: 8px;
  overflow-y: auto;
  list-style: none;
}

/* A room too narrow for four cards of a useful width, or taller than a line of them fills: two lines of two. */
@container (aspect-ratio < 1.4) or (width < 880px) {
  .cards {
    --per-line: 2;
    --lines: 2;
  }
}

/* A name shown whole spans the card inside its padding. */
.card {
  --card-name-left: 20px;
  --card-name-right: 20px;

  position: relative;
  box-sizing: border-box;
  flex: 0 1 calc((100% - (var(--per-line) - 1) * var(--card-gap)) / var(--per-line));
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  max-width: 400px;
  max-height: calc((100% - (var(--lines) - 1) * var(--card-gap)) / var(--lines));
  padding: 20px;
  border: 3px solid rgb(158 234 255 / 0.55);
  border-radius: 16px;
  background: rgb(8 10 16 / 0.9);
  box-shadow: 0 12px 28px rgb(0 0 0 / 0.5);
  color: #f2f4f8;
}

/* A card that may be dragged shows it can be moved. */
.card[draggable='true'] {
  cursor: grab;
}

/* The card lifted, by the keyboard or dragged, and the card whose place a dragged one would take. */
.card.lifted {
  border-color: #f2c94c;
  box-shadow: 0 0 0 3px rgb(242 201 76 / 0.6), 0 12px 28px rgb(0 0 0 / 0.5);
}

.card.drop-place {
  outline: 4px dashed #9eeaff;
  outline-offset: 4px;
}

/* The whole card takes the keyboard's focus; a drag from it moves the card. */
.handle {
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;
}

.handle:focus {
  outline: none;
}

.handle:focus-visible {
  outline: 3px solid #9eeaff;
  outline-offset: 2px;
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

/* The picture gives up its height first when the card must shrink to the room. */
.portrait {
  flex: 0 1 320px;
  min-height: 64px;
  border-radius: 10px;
  --initial-size: 160px;
}

.plate {
  flex: none;
  margin: 4px 0 0;
  font: 600 calc(36px * var(--text-scale, 1))/1.2 Gelasio, Georgia, serif;
}

.card-gauge {
  flex: none;
  padding: 0;
  border-radius: 0;
  background: none;
  box-shadow: none;
}

.card-gauge :deep(.heading) {
  margin-bottom: 6px;
  font-size: calc(26px * var(--text-scale, 1));
}

.card-gauge :deep(.track) {
  height: 14px;
}
</style>
