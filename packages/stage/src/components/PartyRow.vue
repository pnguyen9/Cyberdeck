<script setup lang="ts">
import type { PartyCard } from '../player/partyCards'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import type { StageAnimation } from '../player/stageEffects'
import CharacterLayers from './CharacterLayers.vue'
import GaugeBar from './GaugeBar.vue'
import StagePicture from './StagePicture.vue'

/**
 * The party's cards, `[party]`, in a row along the bottom of the stage, above the menu's buttons: each a name plate
 * over its character's picture, the frame and overlay laid on it, and the gauges standing on it.
 */
defineProps<{ cards: readonly PartyCard[] }>()

const { elements } = usePlayerSurroundings()
/** Each card's element, by character, for the shakes and flashes aimed at its member. */
const cardElements = new Map<string, Element>()

function keepCard(characterId: string, element: unknown) {
    if (element instanceof Element) {
        cardElements.set(characterId, element)
    } else {
        cardElements.delete(characterId)
    }
}

defineExpose({
    /** Plays a shake or a flash aimed at a member on its card, when the party has it. */
    animate(characterId: string, animation: StageAnimation) {
        const element = cardElements.get(characterId)

        if (element !== undefined) {
            void elements.animate(element, animation)
        }
    },
})
</script>

<template>
    <ul class="party">
        <li
            v-for="card in cards"
            :key="card.characterId"
            :ref="element => keepCard(card.characterId, element)"
            class="card"
        >
            <p class="plate">
                {{ card.name }}
            </p>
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
            <GaugeBar
                v-for="gauge in card.gauges"
                :key="gauge.counterId"
                class="card-gauge"
                :gauge="gauge"
            />
        </li>
    </ul>
</template>

<style scoped>
/* Centred along the bottom, its cards' feet just above the row of menu buttons, which rises with a larger text. */
.party {
  position: absolute;
  left: 50%;
  bottom: calc(var(--quick-menu-top, 357px) + 17px);
  display: flex;
  align-items: flex-end;
  gap: 20px;
  margin: 0;
  padding: 0;
  list-style: none;
  transform: translateX(-50%);
  pointer-events: none;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 260px;
  padding: 12px;
  border: 3px solid rgb(158 234 255 / 0.55);
  border-radius: 14px;
  background: rgb(8 10 16 / 0.85);
  box-shadow: 0 10px 28px rgb(0 0 0 / 0.5);
  color: #f2f4f8;
}

.plate {
  margin: 0;
  overflow: hidden;
  font: 600 calc(28px * var(--text-scale, 1))/1.2 Gelasio, Georgia, serif;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.portrait {
  height: 200px;
  border-radius: 8px;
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
  font: 600 110px/1 system-ui, sans-serif;
  color: rgb(255 255 255 / 0.5);
}

.card-gauge {
  padding: 8px 12px 10px;
  border-radius: 10px;
  box-shadow: none;
}

.card-gauge :deep(.heading) {
  margin-bottom: 6px;
  font-size: calc(22px * var(--text-scale, 1));
}

.card-gauge :deep(.track) {
  height: 10px;
}
</style>
