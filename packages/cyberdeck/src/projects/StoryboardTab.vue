<script setup lang="ts">
import { describeCondition, languageName as languageName_, type StoredCondition } from '@cyberdeck/core'
import { renderedElements, useLocale, useMessages } from '@cyberdeck/stage'
import StoryLevel from './StoryLevel.vue'
import StoryGraphView from './StoryGraphView.vue'
import { storyWords } from '../i18n/storyWords'
import { computed, onMounted, ref } from 'vue'
import { commonMessages } from '../i18n/commonMessages'
import { indexMessages } from '../i18n/indexMessages'
import { markerKindOf, storyboardMessages } from '../i18n/storyboardMessages'
import { useEditorSettings } from '../settings/editorSettings'
import { useShortcuts } from '../shortcuts/shortcutStore'
import { actionFor, firstKeysOf, type ShortcutId } from '../shortcuts/shortcuts'
import TagTextEditor from '../editing/TagTextEditor.vue'
import { problemMessage } from '../importing/problemMessages'
import { createBrowserStoryboardScreen } from '../platform/browserStoryboardScreen'
import { useEditorSurroundings } from './editorSurroundings'
import { useEditorNavigation } from './editorNavigation'
import { useEditorPreview } from './editorPreview'
import { useProjectModel } from './projectModel'
import { summariseUses } from './nameUses'
import StoryboardGrid from './StoryboardGrid.vue'
import UnsavedQuestion from './UnsavedQuestion.vue'
import { useUnsavedChanges } from './unsavedChanges'
import StoryTree from './StoryTree.vue'
import { branchPageCount, namesInView as namesInViewOf, stagingOf as stagingOfEntry } from './storyboard/storyboardInspector'
import { useStoryboardBoard, type EditableEntry } from './storyboard/useStoryboardBoard'
import { useStoryboardEditing } from './storyboard/useStoryboardEditing'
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
const indexText = useMessages(indexMessages)
/** The first keys of an action, as shown on buttons. Empty when the author removed them all. */
const keysOf = (actionId: ShortcutId) => firstKeysOf(shortcuts.value, actionId, locale.value)

// The look's colours, readable on its background.
const BRANCH_COLORS = [
    'var(--look-teal)',
    'var(--look-amber)',
    'var(--look-violet)',
    'var(--look-rose)',
    'var(--look-lime)',
    'var(--look-blue)',
]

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

useUnsavedChanges(() => isEditChanged.value, proceed => edits.settleEdit(edits.unsavedQuestion(), proceed))
onMounted(() => board.value?.focus())

function onChapterPicked(event: Event) {
    const select = event.target as HTMLSelectElement
    const chosenId = select.value

    // The picker shows the chapter of the board until the author has answered.
    select.value = chapter.value?.id ?? ''
    edits.pickChapter(chosenId)
}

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

    if (count === null) {
        return
    }
    event.dataTransfer?.setData('text/plain', text.value.draggedEntries(count))

    if (event.dataTransfer !== null) {
        event.dataTransfer.effectAllowed = 'move'
    }
}

function dragOver(elementId: string, event: DragEvent) {
    moves.dragOver(elementId, event.clientX, (event.currentTarget as HTMLElement).getBoundingClientRect())
}

/** The list the pointer is over, from the lane it is in. Null outside every lane. */
function dragOverBoard(event: DragEvent) {
    const laneElement = event.target instanceof Element ? event.target.closest('[data-lane]') : null

    moves.dragOverLane(laneElement === null ? null : Number(laneElement.getAttribute('data-lane')))
}

function branchColor(branch: string): string | undefined {
    const letter = branch.at(-1)

    return letter === undefined ? undefined : BRANCH_COLORS[(letter.charCodeAt(0) - 97) % BRANCH_COLORS.length]
}

const stagingOf = (entry: EditableEntry) => stagingOfEntry(entry, project.value, text.value.inlineStaging)
/** In the grid, the names used inside the block opened. Otherwise, the whole chapter's. */
const namesInView = computed(() => chapter.value === null
    ? []
    : namesInViewOf(chapter.value, project.value, view.value === 'grid' ? blockId.value : null))
const isInViewOpen = ref(true)

/** Names by identifier, looked up for every card the grid draws. */
const characterNames = computed(() => new Map(project.value.characters.map(character => [character.id, character.name])))
const decisionsById = computed(() => new Map(project.value.decisions.map(decision => [decision.id, decision])))
const speakerName = (speakerId: string | null) => speakerId === null ? null : characterNames.value.get(speakerId) ?? null
const conditionText = (condition: StoredCondition) => describeCondition(condition, project.value)
const decisionName = (decisionId: string) => decisionsById.value.get(decisionId)?.name ?? '?'
const valueName = (decisionId: string, valueId: string) =>
    decisionsById.value.get(decisionId)?.values.find(value => value.id === valueId)?.name ?? '?'
const pagesWord = (count: number) => common.value.pageCount(count)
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
            <div class="toolbar">
                <button
                    class="button small story-button"
                    :title="text.upToStory"
                    @click="goUpToStory"
                >↑ {{ text.story }}</button>
                <label class="field chapter-picker">
                    <span>{{ isScene ? text.scene : text.chapter }}</span>
                    <select
                        class="text-input"
                        :value="chapter.id"
                        @change="onChapterPicked"
                    >
                        <optgroup :label="text.chapters">
                            <option
                                v-for="candidate in chapters"
                                :key="candidate.id"
                                :value="candidate.id"
                            >{{ candidate.title ?? common.untitledChapter }}</option>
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
                            @click="openStoryboard(from.documentId, from.nodeId)"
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
                        @click="showView('grid')"
                    >{{ text.grid }}</button>
                    <button
                        class="button small"
                        :class="{ primary: view === 'tree' }"
                        :aria-pressed="view === 'tree'"
                        @click="showView('tree')"
                    >{{ text.tree }}</button>
                    <button
                        class="button small"
                        :class="{ primary: view === 'graph' }"
                        :aria-pressed="view === 'graph'"
                        @click="showView('graph')"
                    >{{ text.graph }}</button>
                    <button
                        class="button small"
                        :class="{ primary: view === 'text' }"
                        :aria-pressed="view === 'text'"
                        @click="showView('text')"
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
                        v-model.number="settings.blockPageLimit"
                        class="text-input"
                        type="number"
                        min="1"
                        max="99"
                        step="1"
                        :aria-label="text.blockLimitLabel"
                    >
                </label>
                <p
                    v-if="view === 'graph'"
                    class="muted keys"
                >{{ text.graphKeys }}</p>
                <p
                    v-else-if="view === 'text'"
                    class="muted keys"
                >{{ blockId === null ? text.textViewChapter : text.textViewBlock }}</p>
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
                        @click="openPanel"
                    >{{ text.allShortcuts }} <kbd>{{ keysOf('showShortcuts') }}</kbd></button>
                </p>
            </div>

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
                <template v-if="editing !== null">
                    <TagTextEditor
                        ref="editor"
                        v-model="editing.text"
                        class="text-view-editor"
                        :vocabulary="vocabulary"
                        :layout="layout"
                        :label="text.textViewLabel"
                        :placeholder="text.pagePlaceholder"
                        @submit="saveEdit"
                        @cancel="revertText"
                    />
                    <ul
                        v-if="editPreview !== null && editPreview.problems.length > 0"
                        class="problems"
                    >
                        <li
                            v-for="(problem, index) in editPreview.problems"
                            :key="index"
                            :class="problem.severity"
                        >{{ problemMessage(problem, locale) }}</li>
                    </ul>
                    <div class="edit-actions">
                        <button
                            class="button primary small"
                            :disabled="!canSaveEdit || !isEditChanged"
                            @click="saveEdit"
                        >{{ common.save }} <kbd>{{ keysOf('save') }}</kbd></button>
                        <button
                            class="button small"
                            :disabled="!isEditChanged"
                            @click="revertText"
                        >{{ text.revertText }} <kbd>{{ keysOf('cancel') }}</kbd></button>
                        <span
                            v-if="isEditChanged"
                            class="changed muted"
                        >● {{ text.notSavedYet }}</span>
                    </div>
                </template>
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
                <aside
                    class="inspector"
                    :class="{ shown: isPanelShown }"
                    aria-live="polite"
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
                    <div
                        v-if="editing !== null"
                        class="edit"
                    >
                        <h3>{{ editing.target.type === 'insert' ? text.newPages : text.edit }}<span
                            v-if="isEditChanged"
                            class="changed"
                            :title="text.notSavedYet"
                        > ●</span></h3>
                        <TagTextEditor
                            ref="editor"
                            v-model="editing.text"
                            :vocabulary="vocabulary"
                            :layout="layout"
                            :label="text.pageText"
                            :placeholder="text.pagePlaceholder"
                            @submit="saveEdit"
                            @cancel="cancelEdit"
                        />
                        <ul
                            v-if="editPreview !== null && editPreview.problems.length > 0"
                            class="problems"
                        >
                            <li
                                v-for="(problem, index) in editPreview.problems"
                                :key="index"
                                :class="problem.severity"
                            >{{ problemMessage(problem, locale) }}</li>
                        </ul>
                        <p
                            v-else-if="editPageCount > 1"
                            class="muted"
                        >{{ text.becomesPages(editPageCount) }}</p>
                        <div class="edit-actions">
                            <button
                                class="button primary small"
                                :disabled="!canSaveEdit"
                                @click="saveEdit"
                            >{{ common.save }} <kbd>{{ keysOf('save') }}</kbd></button>
                            <button
                                class="button small"
                                @click="cancelEdit"
                            >{{ common.cancel }} <kbd>{{ keysOf('cancel') }}</kbd></button>
                        </div>
                    </div>
                    <template v-else-if="focusedEntry?.type === 'card' && focusedEntry.node.type === 'page'">
                        <h3>{{ text.pageHeading(focusedEntry.number, focusedEntry.node.kind) }}</h3>
                        <p
                            v-if="speakerName(focusedEntry.node.speakerId) !== null"
                            class="speaker"
                        >{{ speakerName(focusedEntry.node.speakerId) }}</p>
                        <p class="full-text">{{ focusedEntry.node.text }}</p>
                        <template v-if="stagingOf(focusedEntry).length > 0">
                            <h4>{{ text.staging }}</h4>
                            <ul>
                                <li
                                    v-for="line in stagingOf(focusedEntry)"
                                    :key="line"
                                >{{ line }}</li>
                            </ul>
                        </template>
                    </template>
                    <template v-else-if="focusedEntry?.type === 'card' && focusedEntry.node.type === 'choice'">
                        <h3>{{ text.choiceHeading(focusedEntry.number, decisionName(focusedEntry.node.decisionId)) }}</h3>
                        <p
                            v-if="focusedEntry.node.timeLimitMs !== undefined"
                            class="muted"
                        >{{ text.timeToPick(focusedEntry.node.timeLimitMs / 1000) }}</p>
                        <ul>
                            <li
                                v-for="option in focusedEntry.node.options"
                                :key="option.id"
                            >
                                {{ option.text }} → {{ valueName(focusedEntry.node.decisionId, option.valueId) }}<span
                                    v-if="option.condition !== null"
                                    class="muted"
                                >{{ text.offeredOnlyIf(conditionText(option.condition)) }}</span><span
                                    v-if="option.timeout === true"
                                    class="muted"
                                >{{ text.whenTimeRunsOut }}</span>
                            </li>
                        </ul>
                    </template>
                    <template v-else-if="focusedEntry?.type === 'marker' && focusedEntry.node.type === 'definition'">
                        <h3>{{ text.declaredHere }}</h3>
                        <p class="full-text">{{ focusedEntry.text }}</p>
                        <p class="muted">{{ text.definitionHelp }}</p>
                        <button
                            class="button small"
                            @click="moveToDefinitions(focusedEntry.node.id)"
                        >{{ text.moveToDefinitions }}</button>
                    </template>
                    <template v-else-if="focusedEntry?.type === 'marker' && focusedEntry.node.type === 'play'">
                        <p class="muted">{{ text.marker(text.markerKinds[markerKindOf(focusedEntry.node)], focusedEntry.text) }}</p>
                        <button
                            class="button small"
                            @click="openStoryboard(focusedEntry.node.sceneId)"
                        >{{ text.openScene }}</button>
                    </template>
                    <!-- An unset says what it takes away, `Clues: no more Key`: its kind would only say it twice. -->
                    <p
                        v-else-if="focusedEntry?.type === 'marker' && focusedEntry.node.type === 'unset'"
                        class="muted"
                    >{{ focusedEntry.text }}</p>
                    <p
                        v-else-if="focusedEntry?.type === 'marker'"
                        class="muted"
                    >{{ text.marker(text.markerKinds[markerKindOf(focusedEntry.node)], focusedEntry.text) }}</p>
                    <template v-else-if="focusedBlock?.node.type === 'loop'">
                        <h3>{{ text.loopHeading(focusedBlock.numbers, pagesWord(focusedBlock.pageCount)) }}</h3>
                        <p class="muted">{{ text.loopHelp }}</p>
                        <p
                            v-if="focusedBlock.isEndless"
                            class="warning"
                        >{{ text.endlessLoop }}</p>
                        <p class="muted">{{ text.blockHow(keysOf('edit'), keysOf('editBlock'), keysOf('moveSelectionForward'), keysOf('remove')) }}</p>
                    </template>
                    <template v-else-if="focusedBlock !== null && focusedBlock.node.type === 'condition'">
                        <h3>{{ text.blockHeading(focusedBlock.numbers, pagesWord(focusedBlock.pageCount)) }}</h3>
                        <ul>
                            <li
                                v-for="lane in focusedBlock.branches"
                                :key="lane.containerId ?? ''"
                            >{{ text.branchPages(lane.text ?? '', pagesWord(branchPageCount(lane, focusedBlock))) }}</li>
                        </ul>
                        <p
                            v-if="focusedBlock.allRoutesEnd"
                            class="muted"
                        >{{ text.everyRouteEndsInside }}</p>
                        <p
                            v-else-if="focusedBlock.endingRouteCount > 0"
                            class="muted"
                        >{{ text.someRoutesEndInside(focusedBlock.endingRouteCount, focusedBlock.branches.length) }}</p>
                        <p class="muted">{{ text.blockHow(keysOf('edit'), keysOf('editBlock'), keysOf('moveSelectionForward'), keysOf('remove')) }}</p>
                    </template>
                    <p
                        v-else-if="focusedItem?.element === null"
                        class="muted"
                    >{{ text.emptyBranch }}</p>
                    <p
                        v-else
                        class="muted"
                    >{{ text.selectACard }}</p>
                    <p
                        v-if="editing === null && focusedId !== null && unreachableIds.has(focusedId)"
                        class="warning"
                    >
                        {{ text.cardUnreached }}
                    </p>
                    <p
                        v-if="shownSelection.ids.length > 1"
                        class="muted"
                    >{{ text.selectedCount(shownSelection.ids.length) }}</p>
                    <p
                        v-if="hint !== null"
                        class="hint"
                        role="status"
                    >{{ hint }}</p>
                    <details
                        v-if="namesInView.length > 0"
                        class="in-view"
                        :open="isInViewOpen"
                        @toggle="isInViewOpen = ($event.target as HTMLDetailsElement).open"
                    >
                        <summary>{{ text.inThisView(namesInView.length) }}</summary>
                        <ul>
                            <li
                                v-for="entry in namesInView"
                                :key="`${entry.name.kind}:${entry.name.id}`"
                            >
                                <button
                                    class="link-button name-link"
                                    :title="text.everyPlaceInIndex(indexText.kindLabels[entry.name.kind])"
                                    @click="openIndex(entry.name.kind, entry.name.id)"
                                >{{ entry.name.name }}</button>
                                <span class="muted uses-text">{{
                                    entry.name.kind === 'memory' ? text.memoryPrefix : entry.name.kind === 'counter' ? text.counterPrefix : ''
                                }}{{ summariseUses(entry.name, entry.uses, project, locale) }}</span>
                            </li>
                        </ul>
                    </details>
                    <div
                        v-if="editing === null"
                        class="inspector-actions"
                    >
                        <button
                            v-if="focusedEntry !== null"
                            class="button small"
                            @click="startEditing(focusedEntry)"
                        >{{ text.editCard }} <kbd>{{ keysOf('edit') }}</kbd></button>
                        <button
                            v-if="focusedBlock !== null"
                            class="button small"
                            @click="openElement(focusedBlock.id)"
                        >{{ text.openBlock }} <kbd>{{ keysOf('edit') }}</kbd></button>
                        <button
                            v-if="focusedBlock !== null"
                            class="button small"
                            @click="startEditingBlock(focusedBlock)"
                        >{{ text.editBlock }} <kbd>{{ keysOf('editBlock') }}</kbd></button>
                        <button
                            v-if="focusedEntry?.type === 'card'"
                            class="button small"
                            @click="previewFocused"
                        >{{ text.previewFromHere }} <kbd>{{ keysOf('previewFromHere') }}</kbd></button>
                        <button
                            class="button small"
                            @click="startAdding"
                        >{{ chapter.nodes.length === 0
                            ? text.writeFirstPage
                            : focusedItem?.element === null ? text.writePageHere : text.addPageAfter }} <kbd>{{ keysOf('addPage') }}</kbd></button>
                        <button
                            class="button small"
                            :title="text.newBlockHelp"
                            @click="startAddingBlock"
                        >{{ text.addBlockAfter }} <kbd>{{ keysOf('addBlock') }}</kbd></button>
                    </div>
                </aside>
            </div>
        </template>
    </section>
</template>

<style scoped>
.played-from {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: baseline;
  margin: 0;
  font-size: 13px;
}

.text-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 900px;
}

.text-view-editor {
  min-height: 60vh;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px 24px;
  margin-bottom: 16px;
}

.view-switch {
  display: flex;
  gap: 4px;
}

.board.tree {
  display: block;
  overflow-x: auto;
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

.inspector {
  align-self: start;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--look-surface);
  overflow-wrap: anywhere;
}

/* In a wide window, the panel stays beside the board and follows the scroll. Its handle is not needed. */
@media (min-width: 1000px) {
  .inspector {
    position: sticky;
    top: 12px;
    max-height: calc(100vh - 24px);
    overflow-y: auto;
  }

  .panel-handle {
    display: none;
  }
}

/* Narrow, the panel slides over the board from the right edge of the window, the same panel. */
@media (max-width: 999px) {
  /* Stretched between the edges: aligned at the start, a fixed box would shrink to its content. */
  .inspector {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    align-self: stretch;
    z-index: 20;
    box-sizing: border-box;
    width: min(380px, calc(100vw - 48px));
    overflow-y: auto;
    border-left: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
    border-radius: 0;
    box-shadow: -8px 0 24px rgb(0 0 0 / 0.45);
    transform: translateX(100%);
    visibility: hidden;
    transition: transform 0.2s ease, visibility 0s linear 0.2s;
  }

  .inspector.shown {
    transform: none;
    visibility: visible;
    transition: transform 0.2s ease;
  }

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

.in-view {
  margin-top: 16px;
  padding-top: 10px;
  border-top: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  font-size: 14px;
}

.in-view summary {
  font-weight: 600;
  color: var(--look-soft);
  cursor: pointer;
}

.in-view ul {
  margin-top: 6px;
  padding-left: 0;
  list-style: none;
}

.in-view li {
  margin: 4px 0;
}

.name-link {
  font-size: 14px;
  color: var(--look-accent);
}

.uses-text {
  margin-left: 0.4em;
}

.handle-mark {
  color: var(--look-gold);
}

.changed {
  color: var(--look-gold);
}

.inspector h3 {
  margin: 0 0 8px;
  font-size: 15px;
}

.inspector h4 {
  margin: 12px 0 4px;
  font-size: 13px;
  color: var(--look-muted);
}

.inspector ul {
  margin: 0;
  padding-left: 18px;
  font-size: 14px;
}

.hint {
  color: var(--look-accent);
}

.warning {
  color: var(--look-warning);
}

.only-if {
  margin: 0 0 12px;
  color: var(--look-amber);
}

.full-text {
  font: 16px/1.5 Georgia, serif;
}

.edit {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.edit-actions,
.inspector-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.problems {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
}


kbd {
  margin-left: 4px;
  font: 11px/1 var(--look-font);
  color: var(--look-muted);
}
</style>
