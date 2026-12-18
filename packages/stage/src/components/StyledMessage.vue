<script setup lang="ts">
/** A message cut around its values by `styledMessage`, each value in the element its look names. */
import type { StyledMessageParts } from '../i18n/messageWords'

defineProps<StyledMessageParts>()
</script>

<template>
    <span><template
        v-for="(run, runIndex) in runs"
        :key="runIndex"
    >{{ run.before }}<component :is="run.look">{{ run.value }}</component></template>{{ after }}</span>
</template>
