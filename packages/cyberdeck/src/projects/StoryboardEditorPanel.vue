<script setup lang="ts">
import type { PageLayout } from '@cyberdeck/core'
import { useTemplateRef } from 'vue'
import TagTextEditor from '../editing/TagTextEditor.vue'
import type { TagVocabulary } from '../editing/tagText'
import type { ShortcutId } from '../shortcuts/shortcuts'
import PageProblems from './PageProblems.vue'
import type { ProblemLine } from './session/problemLines'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

/** In the panel, a card or block open as text, or new pages being written, with its problems and how many pages it makes. */
defineProps<{
    /** New pages being written at a slot, or an edit. */
    heading: string
    isChanged: boolean
    vocabulary: TagVocabulary
    layout: PageLayout
    problems: readonly Pick<ProblemLine, 'severity' | 'text'>[]
    pageCount: number
    canSave: boolean
    keysOf: (actionId: ShortcutId) => string
}>()
const emit = defineEmits<{ save: []; cancel: [] }>()
const pageText = defineModel<string>('draft', { required: true })
const editor = useTemplateRef('editor')
const text = useCyberdeckMessages('storyboard')
const common = useCyberdeckMessages('common')

defineExpose({ focus: () => editor.value?.focus() })
</script>

<template>
    <div class="edit">
        <h3>{{ heading }}<span
            v-if="isChanged"
            class="changed"
            :title="text.notSavedYet"
        > ●</span></h3>
        <TagTextEditor
            ref="editor"
            v-model="pageText"
            :vocabulary="vocabulary"
            :layout="layout"
            :label="text.pageText"
            :placeholder="text.pagePlaceholder"
            @submit="emit('save')"
            @cancel="emit('cancel')"
        />
        <PageProblems
            v-if="problems.length > 0"
            :problems="problems"
            size="normal"
        />
        <p
            v-else-if="pageCount > 1"
            class="muted"
        >{{ text.becomesPages({ count: pageCount }) }}</p>
        <div class="edit-actions">
            <button
                class="button primary small"
                :disabled="!canSave"
                @click="emit('save')"
            >{{ common.save }} <kbd>{{ keysOf('save') }}</kbd></button>
            <button
                class="button small"
                @click="emit('cancel')"
            >{{ common.cancel }} <kbd>{{ keysOf('cancel') }}</kbd></button>
        </div>
    </div>
</template>

<style scoped>
/* The class the storyboard's screen adapter tells the editor's focus by. */
.edit {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

h3 {
  margin: 0 0 8px;
  font-size: 15px;
}

.changed {
  color: var(--look-gold);
}

.edit-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

kbd {
  margin-left: 4px;
  font: 11px/1 var(--look-font);
  color: var(--look-muted);
}
</style>
