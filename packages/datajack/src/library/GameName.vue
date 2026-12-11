<script setup lang="ts">
/** A game's name followed by its release, smaller and muted. `small` on a card, where the name is small too. */
defineProps<{ name: string; release: string; small?: boolean }>()
</script>

<template>
    {{ name }} <span
        class="release"
        :class="{ small }"
    >{{ release }}</span>
</template>

<style scoped>
.release {
  font-size: 15px;
  font-weight: 400;
  color: var(--look-muted);
}

.release.small {
  font-size: 13px;
}
</style>
