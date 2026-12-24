<script setup lang="ts">
import { computed } from 'vue'
import { arrowKeyTurn } from '../input/useKeyName'

/** The key a stage button answers to, shown beside or under its name; hidden from screen readers, which the button names. */
const props = defineProps<{ name: string }>()
const turn = computed(() => arrowKeyTurn(props.name))
</script>

<template>
    <kbd
        class="stage-key"
        aria-hidden="true"
        :data-key="name"
    >
        <svg
            v-if="turn !== null"
            class="arrow"
            viewBox="0 0 16 16"
        >
            <path
                d="M14 8H2M7 3L2 8L7 13"
                :transform="`rotate(${turn} 8 8)`"
            />
        </svg>
        <template v-else>{{ name }}</template>
    </kbd>
</template>

<style scoped>
/* An arrow drawn as a shape, as large as a letter: each font gives its own arrow another size and height. */
.arrow {
  width: 1em;
  height: 1em;
  vertical-align: -0.15em;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
