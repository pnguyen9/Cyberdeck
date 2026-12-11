<script setup lang="ts">
import type { ImportProblem } from '@cyberdeck/core'
import { useLocale } from '@cyberdeck/stage'
import { problemMessage } from '../importing/problemMessages'

/** The problems found in text being written as pages, each styled by its severity. */
defineProps<{
    problems: readonly ImportProblem[]
    /** Small beside the Text view's long editor, normal under the panel's editor. */
    size: 'normal' | 'small'
}>()
const locale = useLocale()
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
        >{{ problemMessage(problem, locale) }}</li>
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
