<script setup lang="ts">
import { useMessages } from '../i18n/locale'
import { mapMessages } from '../i18n/mapMessages'
import type { MapKeys } from '../map/useMapLabels'

/**
 * The map's header: the story and which map this is, the endings reached, the way out, the button to
 * the other map (`switchLabel`), and the map's keys, told once the map has cards to move between.
 */
defineProps<{
    storyName: string
    mapName: string
    endingsLine: string | null
    closeLabel: string
    switchLabel?: string | undefined
    showsKeys?: boolean
    keys: MapKeys
    hasCards: boolean
}>()
const emit = defineEmits<{ close: []; switch: [] }>()
const text = useMessages(mapMessages)
</script>

<template>
    <header class="map-header">
        <button
            class="close-button"
            @click="emit('close')"
        >← {{ closeLabel }} <kbd v-if="showsKeys">{{ keys.escape }}</kbd></button>
        <h1>{{ storyName }} <span class="subtitle">{{ mapName }}</span></h1>
        <p
            v-if="endingsLine !== null"
            class="endings"
        >{{ endingsLine }}</p>
        <button
            v-if="switchLabel !== undefined"
            class="close-button switch-button"
            @click="emit('switch')"
        >{{ switchLabel }}</button>
        <p
            v-if="hasCards"
            id="map-keys"
            class="keys-hint"
        >
            <kbd
                v-for="arrow in keys.arrows"
                :key="arrow"
            >{{ arrow }}</kbd> {{ text.fromCardToCard }} ·
            <kbd>{{ keys.ctrl }}</kbd> + <kbd
                v-for="arrow in keys.arrows"
                :key="arrow"
            >{{ arrow }}</kbd> {{ text.turnPage }} ·
            <kbd
                v-for="end in keys.ends"
                :key="end"
            >{{ end }}</kbd> {{ text.startOrLastColumn }}
        </p>
    </header>
</template>

<style scoped>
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
</style>
