<script setup lang="ts">
/** Names written as code, one after the other and separated by commas, within a sentence. */
defineProps<{ items: readonly string[] }>()
</script>

<template>
    <template
        v-for="(item, itemIndex) in items"
        :key="item"
    ><template v-if="itemIndex > 0">, </template><code>{{ item }}</code></template>
</template>
