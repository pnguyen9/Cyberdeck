<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useKeyName } from '../input/useKeyName'
import { useDialogFocus } from '../app/useDialogFocus'
import type { PartyCard } from '../player/partyCards'
import { useStageMessages } from '../i18n/messages'
import CharacterLayers from './CharacterLayers.vue'
import GaugeBar from './GaugeBar.vue'
import StagePicture from './StagePicture.vue'

/**
 * The party checked: its cards over the whole screen, larger than beside the view, each with every gauge shown on it,
 * until the player closes them. Opened by the Party button during a walk, its key, or `[check party]`.
 *
 * `showsKeys`: the close button shows its key, as the player's settings ask.
 */
defineProps<{ cards: readonly PartyCard[]; showsKeys?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const messages = useStageMessages()
const escapeKey = useKeyName('Escape')
/** Nothing on the cards is a control: the keyboard scrolls them. */
const list = useTemplateRef<HTMLElement>('list')

useDialogFocus(() => list.value)
</script>

<template>
    <div
        class="overlay"
        role="dialog"
        :aria-label="messages.player.party"
        @click.stop
        @wheel.stop
    >
        <header class="overlay-header">
            <h2 id="party-title">{{ messages.player.party }}</h2>
            <button
                class="close-button"
                @click="emit('close')"
            >{{ messages.player.close }} <kbd v-if="showsKeys">{{ escapeKey }}</kbd></button>
        </header>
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
                    <CharacterLayers
                        class="portrait"
                        :layers="card.layers"
                    >
                        <StagePicture
                            v-if="card.imageUrl !== null"
                            class="picture"
                            :url="card.imageUrl"
                            :alt="card.pictureName"
                        />
                        <span
                            v-else
                            class="initial"
                            :aria-label="card.pictureName"
                        >{{ card.initial }}</span>
                    </CharacterLayers>
                    <h3 class="plate">
                        {{ card.name }}
                    </h3>
                    <GaugeBar
                        v-for="gauge in card.gauges"
                        :key="gauge.counterId"
                        class="card-gauge"
                        :gauge="gauge"
                    />
                </li>
            </ul>
        </div>
    </div>
</template>

<style scoped>
.overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  padding: 48px 120px;
  background: rgb(5 7 12 / 0.94);
  cursor: default;
}

.overlay-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 32px;
  margin-bottom: 24px;
}

h2 {
  margin: 0;
  font: 600 48px/1.2 system-ui, sans-serif;
  color: #9eeaff;
}

.close-button {
  padding: 10px 24px;
  border: 1px solid rgb(120 220 255 / 0.5);
  border-radius: 8px;
  background: #0e2a36;
  font: 26px/1.2 system-ui, sans-serif;
  color: #9eeaff;
  cursor: pointer;
}

kbd {
  margin-left: 8px;
  font: inherit;
  opacity: 0.6;
}

/*
 * The room the cards share, measured by the container query below: as tall as the overlay leaves under its header,
 * so the cards scale down to it instead of running past the bottom.
 */
.cards-room {
  flex: 1;
  min-height: 0;
  container-type: size;
}

/*
 * Up to four cards on one line, each taking a quarter of the width and at most the whole height; the list scrolls
 * only when even their smallest pictures leave no room for the names and gauges.
 */
.cards {
  --per-line: 4;
  --lines: 1;
  --card-gap: 32px;

  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  align-items: center;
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

.card {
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
  background: rgb(255 255 255 / 0.06);
}

.picture {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.initial {
  display: grid;
  place-items: center;
  height: 100%;
  font: 600 160px/1 system-ui, sans-serif;
  color: rgb(255 255 255 / 0.5);
}

.plate {
  flex: none;
  margin: 4px 0 0;
  overflow: hidden;
  font: 600 calc(36px * var(--text-scale, 1))/1.2 Gelasio, Georgia, serif;
  text-overflow: ellipsis;
  white-space: nowrap;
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
