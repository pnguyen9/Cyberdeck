<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useDialogFocus } from '../app/useDialogFocus'
import { useKeyName } from '../input/useKeyName'
import { useStageMessages } from '../i18n/messages'

/**
 * Asked over the stage before leaving the game. The focus starts on *Stay*, so that a key pressed once too often keeps
 * the player in the game, as Escape does.
 *
 * `isPreview`: an author testing the story is asked about the preview. `showsKeys`: *Stay* shows its key, as the player's
 * settings ask.
 */
defineProps<{ isPreview?: boolean; showsKeys?: boolean }>()
const emit = defineEmits<{ stay: []; leave: [] }>()
const messages = useStageMessages()
const escapeKey = useKeyName('Escape')
const stayButton = useTemplateRef<HTMLButtonElement>('stayButton')

useDialogFocus(() => stayButton.value)
</script>

<template>
    <div
        class="leave-question"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-question-text"
        @click.stop
        @wheel.stop
    >
        <p id="leave-question-text">{{ isPreview ? messages.player.confirmLeavePreview : messages.player.confirmLeave }}</p>
        <div class="answers">
            <button
                ref="stayButton"
                class="answer stay stage-button"
                @click="emit('stay')"
            >{{ messages.player.stay }} <kbd v-if="showsKeys">{{ escapeKey }}</kbd></button>
            <button
                class="answer leave stage-button"
                @click="emit('leave')"
            >{{ messages.player.leave }}</button>
        </div>
    </div>
</template>

<style scoped>
.leave-question {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 40px;
  background: rgb(0 0 0 / 0.8);
  color: #f2f4f8;
  cursor: default;
}

p {
  max-width: min(1200px, 90%);
  margin: 0;
  font: calc(40px * var(--text-scale, 1))/1.4 system-ui, sans-serif;
  text-align: center;
  text-wrap: balance;
}

.answers {
  display: flex;
  gap: 24px;
}

.answer {
  padding: 16px 40px;
  font: 32px/1.2 system-ui, sans-serif;
}

kbd {
  margin-left: 8px;
  font: inherit;
  opacity: 0.6;
}
</style>
