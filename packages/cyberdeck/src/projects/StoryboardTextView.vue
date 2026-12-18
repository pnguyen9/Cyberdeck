<script setup lang="ts">
import type { ImportProblem, PageLayout } from '@cyberdeck/core'
import { useMessages } from '@cyberdeck/stage'
import { useTemplateRef } from 'vue'
import TagTextEditor from '../editing/TagTextEditor.vue'
import type { TagVocabulary } from '../editing/tagText'
import { storyboardMessages } from '../i18n/storyboardMessages'
import type { ShortcutId } from '../shortcuts/shortcuts'
import PageProblems from './PageProblems.vue'
import { useCyberdeckMessages } from '../i18n/messages'

/** The Text view's editor: the chapter, or the block opened, written like a document, saved or reverted whole. */
defineProps<{
    isChanged: boolean
    vocabulary: TagVocabulary
    layout: PageLayout
    problems: readonly ImportProblem[]
    canSave: boolean
    keysOf: (actionId: ShortcutId) => string
}>()
const emit = defineEmits<{ save: []; revert: [] }>()
const storyText = defineModel<string>('draft', { required: true })
const editor = useTemplateRef('editor')
const text = useMessages(storyboardMessages)
const common = useCyberdeckMessages('common')

defineExpose({ focus: () => editor.value?.focus() })
</script>

<template>
    <div class="text-edit">
        <TagTextEditor
            ref="editor"
            v-model="storyText"
            class="text-view-editor"
            :vocabulary="vocabulary"
            :layout="layout"
            :label="text.textViewLabel"
            :placeholder="text.pagePlaceholder"
            @submit="emit('save')"
            @cancel="emit('revert')"
        />
        <PageProblems
            v-if="problems.length > 0"
            :problems="problems"
            size="small"
        />
        <div class="edit-actions">
            <button
                class="button primary small"
                :disabled="!canSave || !isChanged"
                @click="emit('save')"
            >{{ common.save }} <kbd>{{ keysOf('save') }}</kbd></button>
            <button
                class="button small"
                :disabled="!isChanged"
                @click="emit('revert')"
            >{{ text.revertText }} <kbd>{{ keysOf('cancel') }}</kbd></button>
            <span
                v-if="isChanged"
                class="changed muted"
            >● {{ text.notSavedYet }}</span>
        </div>
    </div>
</template>

<style scoped>
.text-edit {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.text-view-editor {
  min-height: 60vh;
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
