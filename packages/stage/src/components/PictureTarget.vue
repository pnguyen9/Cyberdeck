<script setup lang="ts">
/**
 * A foe's picture at a choice on the foes' cards, on the stage or standing in a walk's or a street's view: the red
 * rectangle its card shows while that card is highlighted, and the click and the pointer over its drawing, which its
 * card takes too. The screen readers and the keyboard pick on the cards, so the click is hidden from them.
 *
 * `targetKey`: the card the picture stands for, null while the choice does not offer it. `boxStyle`: where the drawing
 * stands inside the picture's box.
 */
defineProps<{ targetKey: string | null; isMarked: boolean; boxStyle: Record<string, string> }>()
/** `pick`: the picture was clicked, by its card's key; `point`: the pointer came over it, or left it (null). */
const emit = defineEmits<{ pick: [key: string]; point: [key: string | null] }>()
</script>

<template>
    <div
        v-if="isMarked"
        class="target-mark"
        :style="boxStyle"
    />
    <button
        v-if="targetKey !== null"
        class="target"
        :style="boxStyle"
        tabindex="-1"
        aria-hidden="true"
        @mousedown.prevent
        @click.stop="emit('pick', targetKey)"
        @pointerenter="emit('point', targetKey)"
        @pointerleave="emit('point', null)"
    />
</template>

<style scoped>
/* Rounded and drawn a little apart from the drawing, as around the card highlighted. */
.target-mark {
  position: absolute;
  box-sizing: border-box;
  border-radius: 12px;
  outline: 5px solid #ff3b3b;
  outline-offset: 3px;
  pointer-events: none;
}

.target {
  position: absolute;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  pointer-events: auto;
}
</style>
