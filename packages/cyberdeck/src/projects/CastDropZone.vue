<script setup lang="ts">
import { code, styledMessage } from '@cyberdeck/stage'
import { computed } from 'vue'
import CodeList from './CodeList.vue'
import type { PickedFile } from './givenFiles'
import { ACCEPTED_CAST_FILES, DROP_EXAMPLES, FONT_FILE_EXTENSIONS } from './useCastTab'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

/** Where files are dropped or chosen, `heavyWarning` under it naming the very large pictures among the last ones given. */
defineProps<{ isDraggingOver: boolean; heavyWarning: string | null }>()

const emit = defineEmits<{
    dragOver: []
    dragLeave: []
    dropFiles: [files: Iterable<PickedFile>]
    chooseFiles: [files: Iterable<PickedFile>]
}>()

const text = useCyberdeckMessages('cast')
/** The lists of names the drop zone's help shows as code, by the value of its message that stands for each. */
const DROP_HELP_LISTS: Readonly<Record<string, readonly string[]>> = {
    files: DROP_EXAMPLES.files,
    captions: [DROP_EXAMPLES.captions],
    fonts: FONT_FILE_EXTENSIONS,
}
/** The drop zone's help, cut around its lists: each value is worded as its own name, then shown as its list. */
const dropHelp = computed(() => {
    const cut = styledMessage(text.value.dropHelp, { files: code('files'), captions: code('captions'), fonts: code('fonts') })

    return { runs: cut.runs.map(run => ({ before: run.before, items: DROP_HELP_LISTS[run.value] ?? [] })), after: cut.after }
})
</script>

<template>
    <label
        class="drop-zone"
        :class="{ dragging: isDraggingOver }"
        @dragover.prevent="emit('dragOver')"
        @dragleave="emit('dragLeave')"
        @drop.prevent="emit('dropFiles', $event.dataTransfer?.files ?? [])"
    >
        <input
            class="file-input"
            type="file"
            multiple
            :accept="ACCEPTED_CAST_FILES"
            @change="emit('chooseFiles', ($event.target as HTMLInputElement).files ?? [])"
        >
        <strong>{{ text.dropTitle }}</strong>
        <span class="muted"><template
            v-for="(run, runIndex) in dropHelp.runs"
            :key="runIndex"
        >{{ run.before }}<CodeList :items="run.items" /></template>{{ dropHelp.after }}</span>
    </label>
    <p
        v-if="heavyWarning !== null"
        class="warning"
        role="note"
    >{{ heavyWarning }}</p>
</template>

<style scoped>
.drop-zone {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 20px;
  border: 2px dashed var(--look-border-colour);
  border-radius: 8px;
  cursor: pointer;
}

.drop-zone.dragging,
.drop-zone:focus-within {
  border-color: var(--look-accent);
}

.file-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.warning {
  margin: 12px 0 0;
  color: var(--look-warning);
}
</style>
