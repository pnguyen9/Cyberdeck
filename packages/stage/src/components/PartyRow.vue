<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { PartyCard, PartyPlace } from '../player/partyCards'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import type { StageAnimation } from '../player/stageEffects'
import CharacterLayers from './CharacterLayers.vue'
import GaugeBar from './GaugeBar.vue'
import StagePicture from './StagePicture.vue'

/**
 * The party's cards, `[party]`, in a row where `place` puts it: under a framed view, along the bottom edge of the
 * stage or along its top. Each card holds its character's picture, the frame and overlay laid on it, beside its name
 * plate and the gauges standing on it, small enough for the row to leave the characters on the stage in view.
 */
defineProps<{ cards: readonly PartyCard[]; place: PartyPlace }>()

const { elements } = usePlayerSurroundings()
const row = useTemplateRef<HTMLElement>('row')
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
    /** The row, which the layout measures to make room for it. */
    element: () => row.value ?? undefined,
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
    <ul
        ref="row"
        class="party"
        :class="place"
    >
        <li
            v-for="card in cards"
            :key="card.characterId"
            :ref="element => keepCard(card.characterId, element)"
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
            <div class="details">
                <p class="plate">
                    {{ card.name }}
                </p>
                <GaugeBar
                    v-for="gauge in card.gauges"
                    :key="gauge.counterId"
                    class="card-gauge"
                    :gauge="gauge"
                />
            </div>
        </li>
    </ul>
</template>

<style scoped>
/* Centred, at most as wide as the text box, its cards sharing the width. */
.party {
  position: absolute;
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

/* Along the top edge, the gauges standing under it. */
.top {
  top: 16px;
}

/*
 * Under a walk's or a street's view, between the view and the menu's buttons over the message box, narrow enough to
 * leave the movement buttons beside it: their cross is 304 pixels wide, 3% from the stage's side.
 */
.underView {
  bottom: calc(var(--quick-menu-top, 357px) + 12px);
  width: min(var(--box-width), 100% - 2 * (3% + 304px + 16px));
}

.card {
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

/* On a narrow card, the picture gives up some of its width with the name and the gauges. */
.portrait {
  flex: 0 1 84px;
  min-width: 44px;
  height: 84px;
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
  font: 600 52px/1 system-ui, sans-serif;
  color: rgb(255 255 255 / 0.5);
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
  overflow: hidden;
  font: 600 calc(24px * var(--text-scale, 1))/1.2 Gelasio, Georgia, serif;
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
  margin-bottom: 4px;
  font-size: calc(20px * var(--text-scale, 1));
}

.card-gauge :deep(.track) {
  height: 8px;
}
</style>
