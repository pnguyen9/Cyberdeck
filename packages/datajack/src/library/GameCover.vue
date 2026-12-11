<script setup lang="ts">
/** A game's cover, whole at the 16:9 authors make it for. A game without one shows its initial. */
defineProps<{ name: string; coverUrl: string | null }>()
</script>

<template>
    <span
        class="cover"
        :class="{ placeholder: coverUrl === null }"
    >
        <img
            v-if="coverUrl !== null"
            :src="coverUrl"
            alt=""
        >
        <span
            v-else
            aria-hidden="true"
        >{{ name.charAt(0) }}</span>
    </span>
</template>

<style scoped>
.cover {
  display: block;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 6px;
  background: var(--look-ground);
}

.cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover.placeholder {
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--look-accent-fill), var(--look-accent));
  font-size: 48px;
  font-weight: 700;
  color: var(--look-text);
}
</style>
