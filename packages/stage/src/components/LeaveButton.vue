<script setup lang="ts">
import { LEAVE_BUTTON_INSET } from '../player/usePlayerLayout'
import StageKey from './StageKey.vue'

/**
 * The way out of the game, over the top left corner of the window: an arrow, its words shown when pointed at, and its
 * key when the player asks for keys (`keyName`, null for none). The player's layout keeps the framed view's left column
 * under it.
 */
defineProps<{ label: string; keyName: string | null }>()
const emit = defineEmits<{ leave: [] }>()
const inset = `${String(LEAVE_BUTTON_INSET)}px`
</script>

<template>
    <button
        class="leave-button stage-button"
        :aria-label="label"
        @click="emit('leave')"
    >← <span class="leave-label">{{ label }} <StageKey
        v-if="keyName !== null"
        :name="keyName"
    /></span></button>
</template>

<style scoped>
.leave-button {
  position: absolute;
  top: v-bind(inset);
  left: v-bind(inset);
  padding: 6px 12px;
  font: 14px/1.2 system-ui, sans-serif;
  opacity: 0.6;
}

.leave-button:hover,
.leave-button:focus-visible {
  opacity: 1;
}

/* Only the arrow until pointed at, so that it hides little of the stage's corner, a gauge there. */
.leave-button:not(:hover, :focus-visible) .leave-label {
  display: none;
}

/* A screen without a mouse points at nothing: its labels are always shown, its key never. */
@media (hover: none) {
  .leave-button:not(:hover, :focus-visible) .leave-label {
    display: inline;
  }

  .leave-button kbd {
    display: none;
  }
}
</style>
