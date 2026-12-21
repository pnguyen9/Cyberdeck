<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useDialogFocus } from '../app/useDialogFocus'
import type { PartyCard } from '../player/partyCards'
import { useStageMessages } from '../i18n/messages'
import CardName from './CardName.vue'
import CardPortrait from './CardPortrait.vue'
import GaugeBar from './GaugeBar.vue'
import OverlayPanel from './OverlayPanel.vue'

/**
 * The party checked: its cards over the whole screen, larger than beside the view, each with every gauge shown on it,
 * until the player closes them. Opened by the Party button during a walk, its key, or `[check party]`.
 *
 * `showsKeys`: the close button shows its key, as the player's settings ask.
 */
defineProps<{ cards: readonly PartyCard[]; showsKeys?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const messages = useStageMessages()
/** Nothing on the cards is a control: the keyboard scrolls them. */
const list = useTemplateRef<HTMLElement>('list')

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
        <div class="cards-room">
            <ul
                ref="list"
                class="cards panel-focus"
                tabindex="0"
                aria-labelledby="party-title"
            >
                <li
                    v-for="card in cards"
                    :key="card.key"
                    class="card"
                >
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
