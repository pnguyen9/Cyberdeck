<script setup lang="ts">
import { computed } from 'vue'
import type { GameLanguageMenu } from '../settings/gameLanguage'

/** The languages of a game, each named in its own words, and the one picked. */
const props = defineProps<{ menu: GameLanguageMenu }>()
const emit = defineEmits<{ pick: [code: string] }>()
const chosen = computed({ get: () => props.menu.chosen, set: code => emit('pick', code) })
</script>

<template>
    <select
        v-model="chosen"
        class="game-language-select"
    >
        <option
            v-for="language in menu.languages"
            :key="language.code"
            :value="language.code"
            :lang="language.code"
        >{{ language.name }}</option>
    </select>
</template>

<style scoped>
.game-language-select {
  padding: 0.25em 0.4em;
  border: 1px solid #2c3442;
  border-radius: 6px;
  background: #11151d;
  font: inherit;
  color: #e6e9ef;
}
</style>
