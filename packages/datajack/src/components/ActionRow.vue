<script setup lang="ts">
/**
 * A row of buttons under what they act on, wrapping on a narrow screen. `end`: the buttons at the
 * row's end, as a dialog closes. `stacked`: one button under the other, each as wide as the row, so
 * that long labels do not wrap badly.
 */
defineProps<{ end?: boolean; stacked?: boolean }>()
</script>

<template>
    <div
        class="actions"
        :class="{ end, stacked }"
    >
        <slot />
    </div>
</template>

<style scoped>
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: 12px;
}

.actions.end {
  justify-content: flex-end;
}

.actions.stacked {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}
</style>
