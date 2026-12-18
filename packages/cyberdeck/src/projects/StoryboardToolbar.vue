<script setup lang="ts">
import { ref } from 'vue'
import type { ShortcutId } from '../shortcuts/shortcuts'
import type { DocumentChoice } from './storyboard/useStoryboardLabels'
import type { StoryboardView } from './storyboard/storyboardTypes'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

/**
 * Above the board: the way up to the story, the chapter or scene shown and the plays calling a scene,
 * the view, the grid's block limit, and the keys of the view shown.
 */
defineProps<{
    chapterId: string
    isScene: boolean
    /** The chapters and scenes the picker offers, titled as the editor shows them. */
    chapters: readonly DocumentChoice[]
    scenes: readonly DocumentChoice[]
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
const text = useCyberdeckMessages('storyboard')

/**
 * The chapter picked, held only while it is passed on. The select's binding reads it, and that reading is what
 * redraws the picker once a pick is made: it then shows the board's chapter, which becomes the pick only once the
 * board has switched to it, after the author's answer when an edit is unsaved.
 */
const pickedId = ref<string | null>(null)

/**
 * The block limit as typed, held while the field has the focus: a limit refused, such as an empty field, leaves the
 * board's limit in force, which the field shows again once left.
 */
const typedLimit = ref<string | null>(null)

function typeLimit(event: Event) {
    const field = event.target as HTMLInputElement

    typedLimit.value = field.value
    emit('changeBlockPageLimit', field.valueAsNumber)
}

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
                    >{{ candidate.title }}</option>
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
            <span class="limit-entry">
                <input
                    :value="typedLimit ?? blockPageLimit"
                    class="text-input"
                    type="number"
                    min="1"
                    max="99"
                    step="1"
                    :aria-label="text.blockLimitLabel"
                    @input="typeLimit"
                    @blur="typedLimit = null"
                >
                {{ text.blockLimitUnit({ count: blockPageLimit }) }}
            </span>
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
            <template v-else>{{ text.treeKeys({ editKeys: keysOf('edit') }) }}</template>
            {{ text.addAndPreviewKeys({ addKeys: keysOf('addPage'), previewKeys: keysOf('previewFromHere') }) }}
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

.limit-entry {
  display: flex;
  align-items: center;
  gap: 6px;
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
