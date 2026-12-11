<script setup lang="ts">
import { languageName as languageName_ } from '@cyberdeck/core'
import { renderedElements, useLocale, useMessages } from '@cyberdeck/stage'
import StoryLevel from './StoryLevel.vue'
import StoryGraphView from './StoryGraphView.vue'
import { storyWords } from '../i18n/storyWords'
import { onMounted, ref } from 'vue'
import { commonMessages } from '../i18n/commonMessages'
import { storyboardMessages } from '../i18n/storyboardMessages'
import { useEditorSettings } from '../settings/editorSettings'
import { useShortcuts } from '../shortcuts/shortcutStore'
import { actionFor, firstKeysOf, type ShortcutId } from '../shortcuts/shortcuts'
import { browserStoryboardDrag, createBrowserStoryboardScreen } from '../platform/browserStoryboardScreen'
import { useEditorSurroundings } from './editorSurroundings'
import { useEditorNavigation } from './editorNavigation'
import { useEditorPreview } from './editorPreview'
import { useProjectModel } from './projectModel'
import StoryboardEditorPanel from './StoryboardEditorPanel.vue'
import StoryboardGrid from './StoryboardGrid.vue'
import StoryboardInspector from './StoryboardInspector.vue'
import StoryboardTextView from './StoryboardTextView.vue'
import StoryboardToolbar from './StoryboardToolbar.vue'
import UnsavedQuestion from './UnsavedQuestion.vue'
import { useUnsavedChanges } from './unsavedChanges'
import StoryTree from './StoryTree.vue'
import { useStoryboardBoard } from './storyboard/useStoryboardBoard'
import { useStoryboardEditing } from './storyboard/useStoryboardEditing'
import { useStoryboardLabels } from './storyboard/useStoryboardLabels'
import { useStoryboardMoves } from './storyboard/useStoryboardMoves'
import { useStoryboardSelection } from './storyboard/useStoryboardSelection'

const model = useProjectModel()
const navigation = useEditorNavigation()
const { project, chapters, scenes, language } = model
const { openIndex, openStoryboard } = navigation
const { previewFrom } = useEditorPreview()
const { shortcuts, openPanel } = useShortcuts()
const settings = useEditorSettings()
const locale = useLocale()
const text = useMessages(storyboardMessages)
const common = useMessages(commonMessages)
/** The first keys of an action, as shown on buttons. Empty when the author removed them all. */
const keysOf = (actionId: ShortcutId) => firstKeysOf(shortcuts.value, actionId, locale.value)

const board = ref<HTMLElement | null>(null)
const storyLevel = ref<{ focus: () => void } | null>(null)
const editor = ref<{ focus: () => void } | null>(null)
const emit = defineEmits<{ import: [] }>()
const elements = renderedElements()
const { now, textboxLayout: layout } = useEditorSurroundings()

const screen = createBrowserStoryboardScreen({
    board: () => board.value,
    editor: () => editor.value,
    storyLevel: () => storyLevel.value,
    element: elementId => elements.get(elementId),
})

const words = () => storyWords[locale.value]
const storyboard = useStoryboardBoard({
    ...model,
    ...navigation,
    words,
    blockPageLimit: () => settings.value.blockPageLimit,
    messages: () => common.value,
    screen,
})
const edits = useStoryboardEditing({ ...model, ...navigation, board: storyboard, words, layout, messages: () => text.value, screen })
const moves = useStoryboardMoves({
    ...model,
    ...navigation,
    board: storyboard,
    editing: edits,
    now,
    messages: () => ({ ...text.value, undone: common.value.undone, undoneLast: common.value.undoneLast }),
    keysOf,
    screen,
})
const selecting = useStoryboardSelection({
    ...navigation,
    previewFrom,
    board: storyboard,
    editing: edits,
    moves,
    answeredRequests: navigation.answeredStoryboardRequests,
    messages: () => text.value,
    screen,
})
const labels = useStoryboardLabels({ project, board: storyboard, locale: () => locale.value, messages: () => text.value })
const {
    chapter,
    isScene,
    playedFrom,
    view,
    isPanelShown,
    isStoryLevel,
    blockId,
    unreachableIds,
    chapterUnreachableCount,
    level,
    entriesById,
    focusedId,
    hint,
    shownSelection,
    selectedIds,
    focusedItem,
    focusedEntry,
    focusedBlock,
} = storyboard
const {
    editing,
    isEditChanged,
    editingId,
    pending,
    vocabulary,
    editPreview,
    editPageCount,
    canSaveEdit,
    startEditing,
    startEditingBlock,
    startAdding,
    startAddingBlock,
    saveEdit,
    cancelEdit,
    answerSave,
    answerDiscard,
    answerKeepEditing,
    showView,
    revertText,
    goUpToStory,
    openFromStory,
    openFromGraph,
    addBranchFromGraph,
    addOptionFromGraph,
} = edits
const { openElement, goTo, previewFocused } = selecting
const { cutIdSet, dropTarget, moveToDefinitions, moveBranchFromGraph, drop, dropOnPath, endDrag } = moves
const { branchColor, speakerName, decisionName, conditionText, namesInView } = labels

useUnsavedChanges(() => isEditChanged.value, proceed => edits.settleEdit(edits.unsavedQuestion(), proceed))
onMounted(() => board.value?.focus())

function onKeydown(event: KeyboardEvent) {
    const action = actionFor(shortcuts.value, event, 'Storyboard')

    if (action === null || action === 'showShortcuts') {
        return
    }
    event.preventDefault()
    selecting.runAction(action, event.shiftKey)
}

function onPick(elementId: string, event: MouseEvent) {
    selecting.pick(elementId, { extend: event.shiftKey, toggle: event.ctrlKey || event.metaKey })
}

function startDrag(elementId: string, event: DragEvent) {
    const count = moves.startDrag(elementId)

    if (count !== null) {
        browserStoryboardDrag.carry(event, text.value.draggedEntries(count))
    }
}

const dragOver = (elementId: string, event: DragEvent) => moves.dragOver(elementId, event.clientX, browserStoryboardDrag.rectUnder(event))
const dragOverBoard = (event: DragEvent) => moves.dragOverLane(browserStoryboardDrag.laneUnder(event))
</script>

<template>
    <section class="storyboard">
        <StoryLevel
            v-if="isStoryLevel || chapter === null"
            ref="storyLevel"
            @open="openFromStory"
            @import="emit('import')"
        />
        <template v-else>
            <StoryboardToolbar
                v-model:block-page-limit="settings.blockPageLimit"
                :chapter-id="chapter.id"
                :is-scene="isScene"
                :chapters="chapters"
                :scenes="scenes"
                :played-from="playedFrom"
                :view="view"
                :block-id="blockId"
                :keys-of="keysOf"
                @up-to-story="goUpToStory"
                @pick-chapter="edits.pickChapter"
                @open-played-from="openStoryboard"
                @show-view="showView"
                @show-shortcuts="openPanel"
            />

            <p
                v-if="chapter.hollow === true"
                class="muted hollow-note"
                role="note"
            >{{ text.hollowChapter(languageName_(language, locale) ?? language) }}</p>
            <p
                v-if="chapter.condition !== undefined"
                class="only-if"
            >{{ text.playedOnlyIf(conditionText(chapter.condition)) }}</p>
            <p
                v-if="chapterUnreachableCount > 0"
                class="warning"
                role="note"
            >
                {{ text.chapterUnreached(chapterUnreachableCount) }}
            </p>
            <section
                v-if="view === 'text'"
                class="text-view"
            >
                <UnsavedQuestion
                    v-if="pending !== null"
                    :question="pending.question"
                    :can-save="canSaveEdit"
                    :cannot-save-reason="text.cannotSaveEdit"
                    @save="answerSave"
                    @discard="answerDiscard"
                    @keep="answerKeepEditing"
                />
                <StoryboardTextView
                    v-if="editing !== null"
                    ref="editor"
                    v-model:draft="editing.text"
                    :is-changed="isEditChanged"
                    :vocabulary="vocabulary"
                    :layout="layout"
                    :problems="editPreview?.problems ?? []"
                    :can-save="canSaveEdit"
                    :keys-of="keysOf"
                    @save="saveEdit"
                    @revert="revertText"
                />
            </section>
            <StoryGraphView
                v-else-if="view === 'graph'"
                @open="openFromGraph"
                @add-branch="addBranchFromGraph"
                @add-option="addOptionFromGraph"
                @move-branch="moveBranchFromGraph"
            />
            <div
                v-else
                class="layout"
            >
                <div
                    ref="board"
                    class="board"
                    :class="{ tree: view === 'tree' }"
                    tabindex="0"
                    role="listbox"
                    :aria-label="text.storyboard"
                    aria-multiselectable="true"
                    :aria-activedescendant="focusedId === null ? undefined : `${view === 'grid' ? 'element' : 'entry'}-${focusedId}`"
                    @keydown="onKeydown"
                    @dragover.prevent="dragOverBoard"
                    @drop.prevent="drop"
                >
                    <StoryTree
                        v-if="view === 'tree'"
                        :nodes="chapter.nodes"
                        :entries-by-id="entriesById"
                        :focused-id="focusedId"
                        :selected-ids="selectedIds"
                        :editing-id="editingId"
                        :unreachable-ids="unreachableIds"
                        :register="elements.keep"
                        :speaker-name="speakerName"
                        :decision-name="decisionName"
                        :condition-text="conditionText"
                        :branch-color="branchColor"
                        @pick="onPick"
                    />
                    <StoryboardGrid
                        v-else-if="level !== null"
                        :level="level"
                        :chapter-title="isScene ? common.sceneLabel(chapter.title ?? '') : chapter.title ?? common.untitledChapter"
                        :focused-id="focusedId"
                        :selected-ids="selectedIds"
                        :editing-id="editingId"
                        :cut-ids="cutIdSet"
                        :drop-target="dropTarget"
                        :register="elements.keep"
                        :branch-color="branchColor"
                        :speaker-name="speakerName"
                        :decision-name="decisionName"
                        :condition-text="conditionText"
                        @pick="onPick"
                        @open="openElement"
                        @drag-start="startDrag"
                        @drag-over="dragOver"
                        @drop="drop"
                        @drag-end="endDrag"
                        @go-to="goTo"
                        @drop-on-path="dropOnPath"
                    />
                </div>

                <button
                    class="panel-handle"
                    :class="{ shown: isPanelShown }"
                    :aria-expanded="isPanelShown"
                    :title="text.togglePanel(isPanelShown, keysOf('togglePanel'))"
                    @click="isPanelShown = !isPanelShown"
                >
                    {{ isPanelShown ? '▸' : '◂' }}<span
                        v-if="editing !== null"
                        class="handle-mark"
                        :aria-label="text.pageBeingEdited"
                    >✎</span>
                </button>
                <StoryboardInspector
                    :shown="isPanelShown"
                    :is-editing="editing !== null"
                    :focused-entry="focusedEntry"
                    :focused-block="focusedBlock"
                    :is-empty-slot="focusedItem?.element === null"
                    :is-focus-unreached="focusedId !== null && unreachableIds.has(focusedId)"
                    :selected-count="shownSelection.ids.length"
                    :hint="hint"
                    :names-in-view="namesInView"
                    :is-chapter-empty="chapter.nodes.length === 0"
                    :labels="labels"
                    :keys-of="keysOf"
                    @move-to-definitions="moveToDefinitions"
                    @open-scene="openStoryboard"
                    @open-name="openIndex"
                    @edit="startEditing"
                    @open-block="openElement"
                    @edit-block="startEditingBlock"
                    @preview="previewFocused"
                    @add="startAdding"
                    @add-block="startAddingBlock"
                >
                    <template #question>
                        <UnsavedQuestion
                            v-if="pending !== null"
                            :question="pending.question"
                            :can-save="canSaveEdit"
                            :cannot-save-reason="text.cannotSaveEdit"
                            @save="answerSave"
                            @discard="answerDiscard"
                            @keep="answerKeepEditing"
                        />
                    </template>
                    <StoryboardEditorPanel
                        v-if="editing !== null"
                        ref="editor"
                        v-model:draft="editing.text"
                        :is-insert="editing.target.type === 'insert'"
                        :is-changed="isEditChanged"
                        :vocabulary="vocabulary"
                        :layout="layout"
                        :problems="editPreview?.problems ?? []"
                        :page-count="editPageCount"
                        :can-save="canSaveEdit"
                        :keys-of="keysOf"
                        @save="saveEdit"
                        @cancel="cancelEdit"
                    />
                </StoryboardInspector>
            </div>
        </template>
    </section>
</template>

<style scoped>
.text-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 900px;
}

.board.tree {
  display: block;
  overflow-x: auto;
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

@media (min-width: 1000px) {
  .layout {
    grid-template-columns: minmax(0, 1fr) 340px;
  }
}

.board {
  min-height: 200px;
  padding: 12px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 8px;
  outline: none;
}

.board:focus-visible {
  border-color: var(--look-accent);
}

/* In a wide window, the panel stays beside the board: its handle is not needed. */
@media (min-width: 1000px) {
  .panel-handle {
    display: none;
  }
}

/* Narrow, the handle slides the panel over the board from the right edge of the window, and moves with it. */
@media (max-width: 999px) {
  .panel-handle {
    position: fixed;
    top: 50%;
    right: 0;
    z-index: 21;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 12px 6px;
    border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
    border-right: 0;
    border-radius: 8px 0 0 8px;
    background: var(--look-surface);
    font: inherit;
    color: var(--look-accent);
    cursor: pointer;
    transform: translateY(-50%);
    transition: right 0.2s ease;
  }

  .panel-handle.shown {
    right: min(380px, calc(100vw - 48px));
  }
}

.handle-mark {
  color: var(--look-gold);
}

.warning {
  color: var(--look-warning);
}

.only-if {
  margin: 0 0 12px;
  color: var(--look-amber);
}
</style>
