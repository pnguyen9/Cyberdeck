<script setup lang="ts">
/** A short note after a title: how the story ends there, or a warning that it never stops or is never reached. */
defineProps<{ kind: 'ending' | 'unreachable' }>()
</script>

<template>
    <span :class="`${kind}-mark`"><slot /></span>
</template>

<style scoped>
.ending-mark,
.unreachable-mark {
  font-weight: 400;
  color: var(--look-pink);
}

.unreachable-mark {
  color: var(--look-error);
}
</style>
