<script setup lang="ts">
import { StyledMessage, code, styledMessage } from '@cyberdeck/stage'
import { computed } from 'vue'
import FoldedSection from './FoldedSection.vue'
import type { FoeStatsEntry } from './foeStatsSection'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

/** The Index's stats of foes: each kind with its stats, under how a story names a card's counter. */
const props = defineProps<{ entries: FoeStatsEntry[]; example: string; emptyText: string | null; open: boolean }>()
const emit = defineEmits<{ toggle: [isOpen: boolean] }>()
const text = useCyberdeckMessages('index')
const intro = computed(() => styledMessage(text.value.foeStatsIntro, { example: code(props.example) }))
</script>

<template>
    <FoldedSection
        class="foe-stats"
        :title="text.foeStats"
        :count="entries.length"
        :open="open"
        @toggle="emit('toggle', $event)"
    >
        <p class="muted"><StyledMessage v-bind="intro" /></p>
        <p
            v-if="emptyText !== null"
            class="muted"
        >{{ emptyText }}</p>
        <ul class="kinds">
            <li
                v-for="entry in entries"
                :key="entry.key"
            >
                <strong>{{ entry.name }}</strong>
                <span class="muted">{{ entry.statsText }}</span>
                <span
                    v-if="entry.sizeText !== null"
                    class="muted"
                >{{ entry.sizeText }}</span>
            </li>
        </ul>
    </FoldedSection>
</template>

<style scoped>
.kinds {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.kinds li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
