<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useKeyName } from '../input/useKeyName'
import { useDialogFocus } from '../app/useDialogFocus'
import { applyKeyUse } from '../input/keyUse'
import type { SlotSummary } from '../player/useSaves'
import { useSaveLoadPanel } from '../player/useSaveLoadPanel'
import { useStageMessages } from '../i18n/messages'

/**
 * - `file`: the playthrough as a file to download, when saving.
 * - `showsKeys`: the close button shows its key, as the player's settings ask.
 */
const props = defineProps<{
    mode: 'save' | 'load'
    slots: SlotSummary[]
    file?: { url: string; name: string } | null
    showsKeys?: boolean
}>()
const emit = defineEmits<{ close: []; pick: [slot: string] }>()

const messages = useStageMessages()
const escapeKey = useKeyName('Escape')
const { title, pressKey } = useSaveLoadPanel({ mode: () => props.mode, messages: () => messages.value.saveLoad })
/** The panel opens on the first slot that can be picked. With none, it opens on its Close button. */
const slotButtons = useTemplateRef<HTMLButtonElement[]>('slotButtons')
const closeButton = useTemplateRef<HTMLButtonElement>('closeButton')

useDialogFocus(() => slotButtons.value?.find(button => !button.disabled) ?? closeButton.value)
</script>

<template>
    <div
        class="overlay"
        role="dialog"
        :aria-label="title"
        @click.stop
        @wheel.stop
        @keydown="event => applyKeyUse(event, pressKey(event.code))"
    >
        <header class="overlay-header">
            <h2>{{ title }}</h2>
            <button
                ref="closeButton"
                class="close-button"
                @click="emit('close')"
            >{{ messages.saveLoad.close }} <kbd v-if="showsKeys">{{ escapeKey }}</kbd></button>
        </header>
        <div class="slots">
            <button
                v-for="summary in slots"
                ref="slotButtons"
                :key="summary.slot"
                class="slot"
                :disabled="!summary.isEnabled"
                @click="emit('pick', summary.slot)"
            >
                <img
                    v-if="summary.save?.picture !== undefined"
                    class="slot-picture"
                    :src="summary.save.picture"
                    alt=""
                >
                <span
                    v-else
                    class="slot-picture empty"
                />
                <span class="slot-label">{{ summary.label }}</span>
                <template v-if="summary.save !== null">
                    <span class="slot-chapter">{{ summary.save.chapter ?? messages.saveLoad.untitledChapter }}</span>
                    <span class="slot-excerpt">{{ summary.save.excerpt }}</span>
                    <span class="slot-date">{{ summary.savedOn }}</span>
                </template>
                <span
                    v-else
                    class="slot-empty"
                >{{ messages.saveLoad.empty }}</span>
            </button>
        </div>
        <p
            v-if="mode === 'save' && file != null"
            class="to-file"
        >
            <a
                class="file-link"
                :href="file.url"
                :download="file.name"
                @click="emit('close')"
            >{{ messages.saveLoad.saveToFile }}</a>
            {{ messages.saveLoad.saveToFileReason }}
        </p>
    </div>
</template>

<style scoped>
.overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  padding: 48px 160px;
  /* Its heading clear of the leave button over the stage's top left corner. */
  padding-top: max(48px, var(--leave-button-clearance, 0px));
  background: rgb(5 7 12 / 0.92);
  cursor: default;
}

.overlay-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 32px;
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

.to-file {
  margin: 32px 0 0;
  font: 24px/1.5 system-ui, sans-serif;
  color: #a3acbb;
}

.file-link {
  display: inline-block;
  margin-right: 12px;
  padding: 10px 24px;
  border: 1px solid rgb(120 220 255 / 0.5);
  border-radius: 8px;
  background: #0e2a36;
  color: #9eeaff;
  text-decoration: none;
}

kbd {
  margin-left: 8px;
  font: inherit;
  opacity: 0.6;
}

.slots {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 24px;
}

/* The picture of the stage on the left, in the shape of the game's cover. What was saved goes beside it. */
.slot {
  display: grid;
  grid-template-columns: 240px 1fr;
  grid-auto-rows: min-content;
  align-content: start;
  gap: 8px 24px;
  min-height: 190px;
  padding: 24px 28px;
  border: 2px solid rgb(120 220 255 / 0.25);
  border-radius: 14px;
  background: rgb(8 10 16 / 0.85);
  text-align: left;
  color: #e6e9ef;
  cursor: pointer;
}

.slot > :not(.slot-picture) {
  grid-column: 2;
}

.slot-picture {
  grid-row: 1 / span 4;
  width: 240px;
  aspect-ratio: 16 / 9;
  border-radius: 8px;
  object-fit: cover;
}

.slot-picture.empty {
  background: rgb(255 255 255 / 0.06);
}

.slot:hover:not(:disabled),
.slot:focus-visible {
  outline: none;
  border-color: #9eeaff;
  background: #0e2a36;
}

.slot:disabled {
  opacity: 0.45;
  cursor: default;
}

.slot-label {
  font: 600 24px/1.2 system-ui, sans-serif;
  color: #9eeaff;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.slot-chapter {
  font: 600 30px/1.3 system-ui, sans-serif;
}

.slot-excerpt {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  font: 28px/1.4 Gelasio, Georgia, serif;
  color: #c5cad3;
}

.slot-date,
.slot-empty {
  margin-top: auto;
  font: 22px/1.2 system-ui, sans-serif;
  color: #7b8597;
}
</style>
