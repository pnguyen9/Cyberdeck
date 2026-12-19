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

/* The cards side by side, as many to a line as fit, the list scrolling when they do not. */
.cards {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 400px));
  justify-content: center;
  align-content: start;
  gap: 32px;
  margin: 0;
  padding: 8px;
  overflow-y: auto;
  list-style: none;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  border: 3px solid rgb(158 234 255 / 0.55);
  border-radius: 16px;
  background: rgb(8 10 16 / 0.9);
  box-shadow: 0 12px 28px rgb(0 0 0 / 0.5);
  color: #f2f4f8;
}

.portrait {
  height: 320px;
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
  margin: 4px 0 0;
  overflow: hidden;
  font: 600 calc(36px * var(--text-scale, 1))/1.2 Gelasio, Georgia, serif;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-gauge {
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
