<script setup lang="ts">
/** A row of buttons under what they act on, wrapping on a narrow screen. */
</script>

<template>
    <div class="actions">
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
</style>
