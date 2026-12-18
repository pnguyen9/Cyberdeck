<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useStageMessages } from '../i18n/messages'

/** The story's end, or the error that stopped it, with what the player can do next. */
const props = defineProps<{
    /** What stopped the story, shown in place of its end. */
    errorMessage: string | null
    endingName: string | null
    /** The words closing a story without an ending's name. */
    endWords: string
    endingClasses: string[]
    /** How many endings were reached, in the game's language. Null for a story without endings. */
    endingsLine: string | null
    /** The question before starting the game again is shown. */
    isConfirmingNewGame: boolean
    isToBeContinued: boolean
    canGoBack: boolean
    isMapOffered: boolean
    leaveLabel: string
}>()
const emit = defineEmits<{ newGame: []; cancelNewGame: []; back: []; map: []; leave: [] }>()

const messages = useStageMessages()
/** In a story to be continued, the autosave is where the next chapters take the story on. */
const newGameQuestion = computed(() => props.isToBeContinued ? messages.value.player.confirmNewGameToBeContinued : messages.value.player.confirmNewGame)
const newGameButton = useTemplateRef<HTMLButtonElement>('newGameButton')
const cancelNewGameButton = useTemplateRef<HTMLButtonElement>('cancelNewGameButton')

defineExpose({
    /** Hands the focus to the question asked before starting the game again. */
    focusQuestion: () => cancelNewGameButton.value?.focus(),
    /** Hands the focus back to the button that asked to start the game again. */
    focusAsker: () => newGameButton.value?.focus(),
})
</script>

<template>
    <div
        class="end-screen"
        @click.stop
    >
        <p
            :class="errorMessage === null ? ['ending-name', ...endingClasses] : []"
        >{{ errorMessage ?? endingName ?? endWords }}</p>
        <p
            v-if="errorMessage === null && endingsLine !== null"
            class="endings-count"
        >
            {{ endingsLine }}
        </p>
        <p
            v-if="isConfirmingNewGame"
            id="end-confirm"
            class="end-confirm"
        >{{ newGameQuestion }}</p>
        <div
            v-if="isConfirmingNewGame"
            class="end-actions"
        >
            <button
                class="end-button stage-button danger"
                @click="emit('newGame')"
            >{{ messages.player.newGame }}</button>
            <button
                ref="cancelNewGameButton"
                class="end-button stage-button"
                aria-describedby="end-confirm"
                @click="emit('cancelNewGame')"
            >{{ messages.player.cancel }}</button>
        </div>
        <div
            v-else
            class="end-actions"
        >
            <!-- First in order: one Tab from the end screen reaches it. It is never focused at once, so
                 that the keys reading the last page cannot start the game again. -->
            <button
                v-if="errorMessage === null"
                ref="newGameButton"
                class="end-button stage-button"
                @click="emit('newGame')"
            >{{ messages.player.newGame }}</button>
            <button
                v-if="canGoBack"
                class="end-button stage-button"
                @click="emit('back')"
            >{{ messages.player.back }}</button>
            <button
                v-if="isMapOffered && errorMessage === null"
                class="end-button stage-button"
                @click="emit('map')"
            >{{ messages.player.map }}</button>
            <button
                class="end-button stage-button"
                @click="emit('leave')"
            >← {{ leaveLabel }}</button>
        </div>
    </div>
</template>

<style scoped>
.end-screen {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 40px;
  background: rgb(0 0 0 / 0.7);
  font: 56px/1.3 Gelasio, Georgia, serif;
  color: #f2f4f8;
  cursor: default;
}

.end-screen p {
  margin: 0;
}

.end-confirm {
  max-width: min(1200px, 90%);
  font: 32px/1.4 system-ui, sans-serif;
  text-align: center;
}

.endings-count {
  font: 28px/1.3 system-ui, sans-serif;
  color: #a3acbb;
}

.end-actions {
  display: flex;
  gap: 24px;
}

.end-button {
  padding: 16px 40px;
  font: 32px/1.2 system-ui, sans-serif;
}

/* Confirming a new game replaces the autosave: the button says so in a warning red. */
.end-button.danger {
  border-color: rgb(255 140 120 / 0.6);
  background: #361512;
  color: #ffb4a8;
}
</style>
