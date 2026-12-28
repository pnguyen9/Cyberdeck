<script setup lang="ts">
/**
 * Laid over a block of the stage, a card or a gauge: a click or a tap asks for its close-up. Its border lights up under the
 * pointer, as the corner map's does. The keyboard's focus passes it by, the Party panel showing the cards as large, and
 * screen readers read the block itself whole. A swipe or a long press starting on it is the stage's.
 */
const emit = defineEmits<{ enlarge: [event: MouseEvent] }>()
</script>

<template>
    <!-- Pressed, it leaves the focus where it is: Space goes on reading the story once the close-up is closed. -->
    <button
        class="enlarge-button"
        tabindex="-1"
        aria-hidden="true"
        data-stage-gestures
        @mousedown.prevent
        @click.stop="emit('enlarge', $event)"
    />
</template>

<style scoped>
.enlarge-button {
  position: absolute;
  inset: var(--enlarge-inset, 0px);
  z-index: 1;
  border: 3px solid transparent;
  border-radius: inherit;
  background: none;
  cursor: pointer;
  /* The rows and the stacks around it let clicks through. */
  pointer-events: auto;
}

.enlarge-button:hover {
  border-color: #9eeaff;
}
</style>
