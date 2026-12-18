<script setup lang="ts">
import type { ProblemLine } from './session/problemLines'

/** The problems found in text being written as pages, each styled by its severity. */
defineProps<{
    problems: readonly Pick<ProblemLine, 'severity' | 'text'>[]
    /** Small beside the Text view's long editor, normal under the panel's editor. */
    size: 'normal' | 'small'
}>()
</script>

<template>
    <ul
        class="problems"
        :class="size"
    >
        <li
            v-for="(problem, index) in problems"
            :key="index"
            :class="problem.severity"
        >{{ problem.text }}</li>
    </ul>
</template>

<style scoped>
.problems {
  margin: 0;
  padding-left: 18px;
  font-size: 14px;
}

.problems.small {
  font-size: 13px;
}
</style>
