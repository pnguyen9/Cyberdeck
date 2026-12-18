<script setup lang="ts">
/** Over whichever screen is shown, at its top: what could not be done, until the player closes it. */
defineProps<{ message: string; closeLabel: string }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
    <div
        class="screen-problem"
        role="alert"
    >
        <span>{{ message }}</span>
        <button
            class="button"
            type="button"
            @click="emit('close')"
        >{{ closeLabel }}</button>
    </div>
</template>

<style scoped>
.screen-problem {
  position: fixed;
  top: 12px;
  left: 50%;
  z-index: 10;
  transform: translateX(-50%);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  width: max-content;
  max-width: calc(100vw - 24px);
  box-sizing: border-box;
  padding: 10px 16px;
  border: 2px solid var(--look-accent);
  border-radius: 8px;
  background: var(--look-ground);
  font-size: 16px;
  color: var(--look-text);
}
</style>
