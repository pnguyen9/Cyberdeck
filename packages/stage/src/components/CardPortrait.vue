<script setup lang="ts">
import type { PartyCard } from '../player/partyCards'
import CharacterLayers from './CharacterLayers.vue'
import StagePicture from './StagePicture.vue'

/**
 * A card's picture with the frame and overlay laid on it, or its name's initial while it has no file. Its size comes
 * from the card around it, the initial's from `--initial-size`.
 */
defineProps<{ card: PartyCard }>()
</script>

<template>
    <CharacterLayers
        class="portrait"
        :layers="card.layers"
    >
        <StagePicture
            v-if="card.imageUrl !== null"
            class="picture"
            :style="card.pictureStyle"
            :url="card.imageUrl"
            :alt="card.pictureName"
        />
        <span
            v-else
            class="initial"
            :aria-label="card.pictureName"
        >{{ card.initial }}</span>
    </CharacterLayers>
</template>

<style scoped>
.portrait {
  background: rgb(255 255 255 / 0.06);
}

.picture {
  display: block;
  width: 100%;
  box-sizing: border-box;
  height: 100%;
  object-fit: contain;
}

.initial {
  display: grid;
  place-items: center;
  height: 100%;
  font: 600 var(--initial-size)/1 system-ui, sans-serif;
  color: rgb(255 255 255 / 0.5);
}
</style>
