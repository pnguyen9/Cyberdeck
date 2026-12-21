<script setup lang="ts">
import { useProvidedSettingsPanel } from '../settings/useSettingsPanel'
import { useStageMessages } from '../i18n/messages'

/** The inputs of each action, given and taken away one by one, or all put back to their defaults. */
const messages = useStageMessages()
const { keyRows, listen, remove, resetKeys } = useProvidedSettingsPanel()
</script>

<template>
    <div
        v-for="row in keyRows"
        :key="row.action"
        class="key-row"
        :class="{ listening: row.isListening }"
    >
        <span class="setting-name">{{ row.label }}</span>
        <span class="inputs">
            <span
                v-for="input in row.inputs"
                :key="input.id"
                class="input"
            >
                {{ input.name }}
                <button
                    class="remove"
                    :aria-label="input.removeLabel"
                    @click="remove(row.action, input.input)"
                >×</button>
            </span>
            <span
                v-if="row.inputs.length === 0"
                class="none"
            >{{ messages.settings.noInput }}</span>
        </span>
        <button
            class="add"
            @click="listen(row.action)"
        >{{ row.addLabel }}</button>
    </div>
    <p class="setting-value">{{ messages.settings.markTileHelp }}</p>
    <p class="setting-value">{{ messages.settings.walkHelp }}</p>
    <p class="setting-value">{{ messages.settings.choiceKeysHelp }}</p>
    <p class="setting-value">{{ messages.settings.cancelHelp }}</p>
    <p class="setting-value touch-help">{{ messages.settings.touchHelp }}</p>
    <button
        class="wide-button"
        @click="resetKeys"
    >{{ messages.settings.defaultKeys }}</button>
</template>

<style scoped>
.key-row {
  display: grid;
  grid-template-columns: 240px 1fr auto;
  align-items: center;
  gap: 16px;
  padding: 6px 12px;
  border-radius: 8px;
}

.key-row.listening {
  background: #0e2a36;
}

.inputs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.input {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px 2px 12px;
  border: 1px solid rgb(120 220 255 / 0.3);
  /*
   * A radius just under half the chip's height rather than a huge one the browser must scale down:
   * Firefox, drawing with the graphics card on a zoomed page, leaves seams where the halves meet.
   */
  border-radius: 14px;
  font-size: 20px;
}

.remove {
  appearance: none;
  padding: 0 4px;
  border: 0;
  background: none;
  font: inherit;
  color: #a3acbb;
  cursor: pointer;
}

.none {
  color: #a3acbb;
}

/* Fingers are told only on screens without a mouse. */
.touch-help {
  display: none;
}

@media (hover: none) {
  .touch-help {
    display: block;
  }
}
</style>
