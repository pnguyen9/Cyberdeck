<script setup lang="ts">
import { computed } from 'vue'
import { isArrowKeyName } from '../input/useKeyName'

/** The key a stage button answers to, shown beside or under its name; hidden from screen readers, which the button names. */
const props = defineProps<{ name: string }>()
const isArrow = computed(() => isArrowKeyName(props.name))
</script>

<template>
    <kbd
        class="stage-key"
        aria-hidden="true"
    ><span :class="{ arrow: isArrow }">{{ name }}</span></kbd>
</template>

<style scoped>
/* An arrow drawn as large as a letter beside it, and raised to the middle of the badge. */
.arrow {
  display: inline-block;
  transform: scale(1.5) translateY(-0.2em);
}
</style>
