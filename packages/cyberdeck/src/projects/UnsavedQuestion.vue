<script setup lang="ts">
import { useMessages } from '@cyberdeck/stage'
import { onMounted, useTemplateRef } from 'vue'
import { editorMessages } from '../i18n/editorMessages'

/**
 * Asks what to do with changes not saved, before what would lose them: the first button that can be
 * pressed takes the focus, and Escape keeps editing.
 */
const props = defineProps<{ question: string; canSave: boolean; cannotSaveReason?: string }>()
const emit = defineEmits<{ save: []; discard: []; keep: [] }>()
const saveButton = useTemplateRef<HTMLButtonElement>('saveButton')
const discardButton = useTemplateRef<HTMLButtonElement>('discardButton')

onMounted(() => (props.canSave ? saveButton.value : discardButton.value)?.focus())

function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        emit('keep')
    }
}
const text = useMessages(editorMessages)
</script>

<template>
    <div
        class="pending"
        role="alertdialog"
        :aria-label="text.unsavedChanges"
        @keydown="onKeydown"
    >
        <p>{{ question }}</p>
        <p
            v-if="!canSave && cannotSaveReason !== undefined"
            class="muted"
        >{{ cannotSaveReason }}</p>
        <div class="pending-actions">
            <button
                ref="saveButton"
                class="button primary small"
                :disabled="!canSave"
                @click="emit('save')"
            >{{ text.save }}</button>
            <button
                ref="discardButton"
                class="button small danger"
                @click="emit('discard')"
            >{{ text.discard }}</button>
            <button
                class="button small"
                @click="emit('keep')"
            >{{ text.keepEditing }}</button>
        </div>
    </div>
</template>

<style scoped>
.pending {
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid var(--look-amber);
  border-radius: 8px;
  background: var(--look-amber-fill);
}

.pending p {
  margin: 0 0 8px;
}

.pending-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
