<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import { useKeyName } from '../input/useKeyName'
import { useFocusedElement } from '../app/focusedElement'
import { focusAndReveal, useDialogFocus } from '../app/useDialogFocus'
import { applyKeyUse } from '../input/keyUse'
import { useBacklogPanel, type BacklogLine } from '../player/useBacklogPanel'
import { useStageMessages } from '../i18n/messages'

/**
 * `lockedNote`: in a part played as a game, why the lines can only be read, not gone back to.
 * `showsKeys`: the close button shows its key, as the player's settings ask.
 */
const props = defineProps<{ lines: BacklogLine[]; lockedNote?: string | null; showsKeys?: boolean }>()
const emit = defineEmits<{ close: []; goBack: [stopIndex: number] }>()

const list = useTemplateRef<HTMLElement>('list')
const messages = useStageMessages()
const escapeKey = useKeyName('Escape')

const lineButtons = useTemplateRef<HTMLButtonElement[]>('lineButtons')
const focusedElement = useFocusedElement()
const backlog = useBacklogPanel({ lines: () => props.lines, lockedNote: () => props.lockedNote })
const { shownLines, isLocked, tabLineIndex } = backlog

/** The most recent lines are at the bottom, where the reader's eye already is. */
onMounted(() => {
    if (list.value !== null) {
        list.value.scrollTop = list.value.scrollHeight
    }
})
/**
 * The focus starts on the list, not on a line: a key pressed out of habit (Space, Enter) cannot go
 * back in the story. A first arrow, Home or End enters the lines.
 */
useDialogFocus(() => list.value)

function onKeydown(event: KeyboardEvent) {
    applyKeyUse(event, backlog.pressKey(event.code))
    const buttons = lineButtons.value ?? []
    const shownList = list.value

    if (shownList === null) {
        return
    }
    const focused = focusedElement()
    const index = backlog.lineToFocus(event.code, {
        count: buttons.length,
        focusedIndex: buttons.findIndex(button => button === focused),
        screenHeight: () => shownList.getBoundingClientRect().height,
        lineTop: lineIndex => buttons[lineIndex]?.getBoundingClientRect().top ?? 0,
    })

    if (index !== null) {
        event.preventDefault()
        focusAndReveal(buttons[index])
    }
}
</script>

<template>
    <div
        class="overlay"
        role="dialog"
        :aria-label="messages.backlog.log"
        @click.stop
        @wheel.stop
        @keydown="onKeydown"
    >
        <header class="overlay-header">
            <h2>{{ messages.backlog.log }}</h2>
            <span class="hint">{{ lockedNote ?? messages.backlog.hint }}</span>
            <button
                class="close-button"
                @click="emit('close')"
            >{{ messages.backlog.close }} <kbd v-if="showsKeys">{{ escapeKey }}</kbd></button>
        </header>
        <ol
            ref="list"
            class="lines panel-focus"
            :tabindex="isLocked || lines.length === 0 ? 0 : -1"
            :aria-label="messages.backlog.log"
        >
            <li
                v-if="lines.length === 0"
                class="empty"
            >{{ messages.backlog.nothingRead }}</li>
            <li
                v-for="(line, lineIndex) in shownLines"
                :key="line.stopIndex"
            >
                <button
                    ref="lineButtons"
                    class="line panel-focus"
                    :class="{ choice: line.isChoice }"
                    :disabled="isLocked"
                    :tabindex="lineIndex === tabLineIndex ? 0 : -1"
                    @focus="backlog.onLineFocus(lineIndex)"
                    @click="emit('goBack', line.stopIndex)"
                >
                    <span
                        v-if="line.speaker !== null"
                        class="speaker"
                    >{{ line.speaker }}</span>
                    <span class="text"><template v-if="line.isChoice">▸ </template><span
                        v-for="run in line.runs"
                        :key="run.start"
                        :class="run.classes"
                    >{{ run.text }}</span></span>
                </button>
            </li>
        </ol>
    </div>
</template>

<style scoped>
.line:disabled {
  cursor: default;
}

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
  align-items: baseline;
  gap: 32px;
  margin-bottom: 24px;
}

h2 {
  margin: 0;
  font: 600 48px/1.2 system-ui, sans-serif;
  color: #9eeaff;
}

.hint {
  flex: 1;
  font: 26px/1.2 system-ui, sans-serif;
  color: #7b8597;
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

.lines {
  flex: 1;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.line {
  display: grid;
  grid-template-columns: 220px 1fr;
  gap: 24px;
  width: 100%;
  padding: 16px 20px;
  border: none;
  border-radius: 10px;
  background: none;
  text-align: left;
  font: 36px/1.45 Gelasio, Georgia, serif;
  color: #e6e9ef;
  cursor: pointer;
}

.line:hover {
  background: rgb(var(--stage-cyan) / 0.08);
}

.speaker {
  font: 600 30px/1.6 system-ui, sans-serif;
  color: #9eeaff;
}

.text {
  grid-column: 2;
}

.choice .text {
  color: #f5c451;
}

.empty {
  font: 32px/1.4 system-ui, sans-serif;
  color: #7b8597;
}
</style>

