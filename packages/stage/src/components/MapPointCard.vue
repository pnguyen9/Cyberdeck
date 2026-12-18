<script setup lang="ts">
import type { SaveData } from '@cyberdeck/core'
import { computed } from 'vue'
import { CARD_PADDING_TOP, HEADER_HEIGHT } from '../map/mapLayout'
import type { MapCard } from '../map/useMapLabels'
import { useStageMessages } from '../i18n/messages'

/**
 * What a point's card holds: its chapter and decision, its options, the values the journal showed
 * there (`card.values`, over the card while `isValuesShown`) and the way to play from it. Its buttons take
 * the card's `tabIndex`.
 */
const props = defineProps<{
    card: Extract<MapCard, { type: 'point' }>
    tabIndex: 0 | -1
    isValuesShown: boolean
}>()
const emit = defineEmits<{
    play: [save: SaveData]
    toggleValues: []
    hideValues: []
    highlight: [optionId: string]
    clearHighlight: []
}>()
const messages = useStageMessages()
const valuesId = computed(() => `map-values-${props.card.node.key}`)
</script>

<template>
    <div
        class="point-header"
        :style="{ height: `${HEADER_HEIGHT - CARD_PADDING_TOP}px` }"
    >
        <p class="chapter">{{ card.chapter }}</p>
        <h2>{{ card.node.decisionName }}</h2>
    </div>
    <p
        v-if="isValuesShown"
        :id="valuesId"
        class="values"
        :style="{ top: `${HEADER_HEIGHT}px` }"
        @click="emit('hideValues')"
    >{{ card.values }}</p>
    <ul class="options">
        <li
            v-for="option in card.options"
            :key="option.id"
            :class="{ untried: !option.isTaken }"
            @mouseenter="emit('highlight', option.id)"
            @mouseleave="emit('clearHighlight')"
        >
            <button
                v-if="option.playFrom !== null"
                class="option-play"
                :tabindex="tabIndex"
                :title="messages.map.playOption({ option: option.text })"
                :aria-label="messages.map.playOption({ option: option.text })"
                @focus="emit('highlight', option.id)"
                @blur="emit('clearHighlight')"
                @click="emit('play', option.playFrom)"
            >
                ▶
            </button>
            <span v-else>{{ option.mark }}</span> {{ option.text }}
        </li>
    </ul>
    <!-- After the options, in the order Tab goes through a card's buttons; drawn in its corner all the same. -->
    <button
        v-if="card.values !== undefined"
        class="values-button"
        :tabindex="tabIndex"
        :aria-label="messages.map.showValues"
        :aria-expanded="isValuesShown"
        :aria-controls="valuesId"
        @click="emit('toggleValues')"
    >
        i
    </button>
    <button
        v-if="card.playFrom !== null"
        class="play-button"
        :tabindex="tabIndex"
        @click="emit('play', card.playFrom)"
    >{{ messages.map.playFromHere }}</button>
    <p
        v-else
        class="forward-only"
    >{{ messages.map.forwardOnly }}</p>
</template>

<style scoped>
.point-header {
  padding-right: 30px;
}

.chapter {
  margin: 0;
  font-size: 12px;
  color: #7b8597;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.point-header h2 {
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
</style>
