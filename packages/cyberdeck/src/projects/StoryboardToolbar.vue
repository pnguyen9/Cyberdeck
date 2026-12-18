<script setup lang="ts">
import type { ChapterDocument } from '@cyberdeck/core'
import { useMessages } from '@cyberdeck/stage'
import { ref } from 'vue'
import { storyboardMessages } from '../i18n/storyboardMessages'
import type { ShortcutId } from '../shortcuts/shortcuts'
import { documentTitle } from './storyboard/documentTitle'
import type { StoryboardView } from './storyboard/storyboardTypes'
import { useCyberdeckMessages } from '../i18n/messages'

/**
 * Above the board: the way up to the story, the chapter or scene shown and the plays calling a scene,
 * the view, the grid's block limit, and the keys of the view shown.
 */
defineProps<{
    chapterId: string
    isScene: boolean
    chapters: readonly ChapterDocument[]
    scenes: readonly ChapterDocument[]
    playedFrom: readonly { documentId: string; nodeId: string; title: string }[]
    view: StoryboardView
    /** A chapter or a scene, as the picker's label says. */
    documentKind: string
    /** What the text view holds: the chapter, or the block opened. */
    textViewNote: string
    keysOf: (actionId: ShortcutId) => string
    /** Blocks holding more pages show as one card. */
    blockPageLimit: number
}>()
const emit = defineEmits<{
    upToStory: []
    pickChapter: [chapterId: string]
    openPlayedFrom: [documentId: string, nodeId: string]
    showView: [view: StoryboardView]
    showShortcuts: []
    /** The limit as typed: not a number when the field is empty. */
    changeBlockPageLimit: [limit: number]
}>()
const text = useMessages(storyboardMessages)
const common = useCyberdeckMessages('common')

/**
 * The chapter picked, held only while it is passed on. The select's binding reads it, and that reading is what
 * redraws the picker once a pick is made: it then shows the board's chapter, which becomes the pick only once the
 * board has switched to it, after the author's answer when an edit is unsaved.
 */
const pickedId = ref<string | null>(null)

function pickChapter(event: Event) {
    pickedId.value = (event.target as HTMLSelectElement).value
    emit('pickChapter', pickedId.value)
    pickedId.value = null
}
</script>

<template>
    <div class="toolbar">
        <button
            class="button small story-button"
            :title="text.upToStory"
            @click="emit('upToStory')"
        >↑ {{ text.story }}</button>
        <label class="field chapter-picker">
            <span>{{ documentKind }}</span>
            <select
                class="text-input"
                :value="pickedId ?? chapterId"
                @change="pickChapter"
            >
                <optgroup :label="text.chapters">
                    <option
                        v-for="candidate in chapters"
                        :key="candidate.id"
                        :value="candidate.id"
                    >{{ documentTitle(candidate, false, common) }}</option>
                </optgroup>
                <optgroup
                    v-if="scenes.length > 0"
                    :label="text.scenes"
                >
                    <option
                        v-for="candidate in scenes"
                        :key="candidate.id"
                        :value="candidate.id"
                    >{{ candidate.title }}</option>
                </optgroup>
            </select>
        </label>
        <p
            v-if="isScene"
            class="played-from"
        >
            <template v-if="playedFrom.length > 0">
                {{ text.playedFrom }}
                <button
                    v-for="from in playedFrom"
                    :key="from.nodeId"
                    class="link-button"
                    @click="emit('openPlayedFrom', from.documentId, from.nodeId)"
                >{{ from.title }}</button>
            </template>
            <span
                v-else
                class="muted"
            >{{ text.playedFromNowhere }}</span>
        </p>
        <div
            class="view-switch"
            role="group"
            :aria-label="text.view"
        >
            <button
                class="button small"
                :class="{ primary: view === 'grid' }"
                :aria-pressed="view === 'grid'"
                @click="emit('showView', 'grid')"
            >{{ text.grid }}</button>
            <button
                class="button small"
                :class="{ primary: view === 'tree' }"
                :aria-pressed="view === 'tree'"
                @click="emit('showView', 'tree')"
            >{{ text.tree }}</button>
            <button
                class="button small"
                :class="{ primary: view === 'graph' }"
                :aria-pressed="view === 'graph'"
                @click="emit('showView', 'graph')"
            >{{ text.graph }}</button>
            <button
                class="button small"
                :class="{ primary: view === 'text' }"
                :aria-pressed="view === 'text'"
                @click="emit('showView', 'text')"
            >{{ text.textView }}</button>
        </div>
        <label
            class="field block-limit"
            :class="{ unused: view !== 'grid' }"
            :inert="view !== 'grid'"
            :title="text.blockLimitTitle"
        >
            <span>{{ text.blockLimit }}</span>
            <input
                :value="blockPageLimit"
                class="text-input"
                type="number"
                min="1"
                max="99"
                step="1"
                :aria-label="text.blockLimitLabel"
                @input="emit('changeBlockPageLimit', ($event.target as HTMLInputElement).valueAsNumber)"
            >
        </label>
        <p
            v-if="view === 'graph'"
            class="muted keys"
        >{{ text.graphKeys }}</p>
        <p
            v-else-if="view === 'text'"
            class="muted keys"
        >{{ textViewNote }}</p>
        <p
            v-else
            class="muted keys"
        >
            <template v-if="view === 'grid'">
                {{ text.gridKeys({
                    select: keysOf('toggleSelected'),
                    back: keysOf('moveSelectionBack'),
                    forward: keysOf('moveSelectionForward'),
                    cut: keysOf('cut'),
                    paste: keysOf('paste'),
                    edit: keysOf('edit'),
                    leave: keysOf('leave'),
                }) }}
            </template>
            <template v-else>{{ text.treeKeys(keysOf('edit')) }}</template>
            {{ text.addAndPreviewKeys(keysOf('addPage'), keysOf('previewFromHere')) }}
            <button
                class="link-button"
                @click="emit('showShortcuts')"
            >{{ text.allShortcuts }} <kbd>{{ keysOf('showShortcuts') }}</kbd></button>
        </p>
    </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px 24px;
  margin-bottom: 16px;
}

.played-from {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: baseline;
  margin: 0;
  font-size: 13px;
}

.view-switch {
  display: flex;
  gap: 4px;
}

.block-limit input {
  width: 64px;
}

/* Kept in its place, unseen, so that switching views never moves the switch from under the pointer. */
.block-limit.unused {
  visibility: hidden;
}

.chapter-picker {
  min-width: 260px;
}

.keys {
  flex-basis: 100%;
  margin: 0;
  font-size: 13px;
}

kbd {
  margin-left: 4px;
  font: 11px/1 var(--look-font);
  color: var(--look-muted);
}
</style>
