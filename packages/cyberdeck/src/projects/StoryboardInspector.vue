<script setup lang="ts">
import type { NameKind } from '@cyberdeck/core'
import { useMessages } from '@cyberdeck/stage'
import { ref } from 'vue'
import { commonMessages } from '../i18n/commonMessages'
import { indexMessages } from '../i18n/indexMessages'
import { markerKindOf, storyboardMessages } from '../i18n/storyboardMessages'
import type { ShortcutId } from '../shortcuts/shortcuts'
import { branchPageCount } from './storyboard/storyboardInspector'
import type { BlockElement, EditableEntry } from './storyboard/useStoryboardBoard'
import type { NameInView, StoryboardLabels } from './storyboard/useStoryboardLabels'

/**
 * The panel beside the board: the question about changes not saved, the edit open or what the focus is
 * on, the selection's size, the hint, the names in view, and what can be done from there.
 */
defineProps<{
    shown: boolean
    isEditing: boolean
    focusedEntry: EditableEntry | null
    focusedBlock: BlockElement | null
    /** The focus is on an empty slot of the grid: a branch with nothing in it yet. */
    isEmptySlot: boolean
    isFocusUnreached: boolean
    selectedCount: number
    hint: string | null
    namesInView: readonly NameInView[]
    isChapterEmpty: boolean
    labels: Pick<StoryboardLabels, 'speakerName' | 'decisionName' | 'valueName' | 'conditionText' | 'stagingOf'>
    keysOf: (actionId: ShortcutId) => string
}>()
const emit = defineEmits<{
    moveToDefinitions: [nodeId: string]
    openScene: [sceneId: string]
    openName: [kind: NameKind, id: string]
    edit: [entry: EditableEntry]
    openBlock: [blockId: string]
    editBlock: [block: BlockElement]
    preview: []
    add: []
    addBlock: []
}>()

defineSlots<{
    /** What to do with the changes not saved, when something would leave them. */
    question: () => unknown
    /** The edit open, shown in place of what the focus is on. */
    default: () => unknown
}>()
const text = useMessages(storyboardMessages)
const common = useMessages(commonMessages)
const indexText = useMessages(indexMessages)
const pagesWord = (count: number) => common.value.pageCount(count)
const isInViewOpen = ref(true)
</script>

<template>
    <aside
        class="inspector"
        :class="{ shown }"
        aria-live="polite"
    >
        <slot name="question" />
        <slot v-if="isEditing" />
        <template v-else-if="focusedEntry?.type === 'card' && focusedEntry.node.type === 'page'">
            <h3>{{ text.pageHeading(focusedEntry.number, focusedEntry.node.kind) }}</h3>
            <p
                v-if="labels.speakerName(focusedEntry.node.speakerId) !== null"
                class="speaker"
            >{{ labels.speakerName(focusedEntry.node.speakerId) }}</p>
            <p class="full-text">{{ focusedEntry.node.text }}</p>
            <template v-if="labels.stagingOf(focusedEntry).length > 0">
                <h4>{{ text.staging }}</h4>
                <ul>
                    <li
                        v-for="line in labels.stagingOf(focusedEntry)"
                        :key="line"
                    >{{ line }}</li>
                </ul>
            </template>
        </template>
        <template v-else-if="focusedEntry?.type === 'card' && focusedEntry.node.type === 'choice'">
            <h3>{{ text.choiceHeading(focusedEntry.number, labels.decisionName(focusedEntry.node.decisionId)) }}</h3>
            <p
                v-if="focusedEntry.node.timeLimitMs !== undefined"
                class="muted"
            >{{ text.timeToPick(focusedEntry.node.timeLimitMs / 1000) }}</p>
            <ul>
                <li
                    v-for="option in focusedEntry.node.options"
                    :key="option.id"
                >
                    {{ option.text }} → {{ labels.valueName(focusedEntry.node.decisionId, option.valueId) }}<span
                        v-if="option.condition !== null"
                        class="muted"
                    >{{ text.offeredOnlyIf(labels.conditionText(option.condition)) }}</span><span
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
                @click="emit('moveToDefinitions', focusedEntry.node.id)"
            >{{ text.moveToDefinitions }}</button>
        </template>
        <template v-else-if="focusedEntry?.type === 'marker' && focusedEntry.node.type === 'play'">
            <p class="muted">{{ text.marker(text.markerKinds[markerKindOf(focusedEntry.node)], focusedEntry.text) }}</p>
            <button
                class="button small"
                @click="emit('openScene', focusedEntry.node.sceneId)"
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
            v-else-if="isEmptySlot"
            class="muted"
        >{{ text.emptyBranch }}</p>
        <p
            v-else
            class="muted"
        >{{ text.selectACard }}</p>
        <p
            v-if="!isEditing && isFocusUnreached"
            class="warning"
        >
            {{ text.cardUnreached }}
        </p>
        <p
            v-if="selectedCount > 1"
            class="muted"
        >{{ text.selectedCount(selectedCount) }}</p>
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
                    :key="entry.key"
                >
                    <button
                        class="link-button name-link"
                        :title="text.everyPlaceInIndex(indexText.kindLabels[entry.kind])"
                        @click="emit('openName', entry.kind, entry.id)"
                    >{{ entry.name }}</button>
                    <span class="muted uses-text">{{ entry.usesText }}</span>
                </li>
            </ul>
        </details>
        <div
            v-if="!isEditing"
            class="inspector-actions"
        >
            <button
                v-if="focusedEntry !== null"
                class="button small"
                @click="emit('edit', focusedEntry)"
            >{{ text.editCard }} <kbd>{{ keysOf('edit') }}</kbd></button>
            <button
                v-if="focusedBlock !== null"
                class="button small"
                @click="emit('openBlock', focusedBlock.id)"
            >{{ text.openBlock }} <kbd>{{ keysOf('edit') }}</kbd></button>
            <button
                v-if="focusedBlock !== null"
                class="button small"
                @click="emit('editBlock', focusedBlock)"
            >{{ text.editBlock }} <kbd>{{ keysOf('editBlock') }}</kbd></button>
            <button
                v-if="focusedEntry?.type === 'card'"
                class="button small"
                @click="emit('preview')"
            >{{ text.previewFromHere }} <kbd>{{ keysOf('previewFromHere') }}</kbd></button>
            <button
                class="button small"
                @click="emit('add')"
            >{{ isChapterEmpty
                ? text.writeFirstPage
                : isEmptySlot ? text.writePageHere : text.addPageAfter }} <kbd>{{ keysOf('addPage') }}</kbd></button>
            <button
                class="button small"
                :title="text.newBlockHelp"
                @click="emit('addBlock')"
            >{{ text.addBlockAfter }} <kbd>{{ keysOf('addBlock') }}</kbd></button>
        </div>
    </aside>
</template>

<style scoped>
.inspector {
  align-self: start;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--look-surface);
  overflow-wrap: anywhere;
}

/* In a wide window, the panel stays beside the board and follows the scroll. */
@media (min-width: 1000px) {
  .inspector {
    position: sticky;
    top: 12px;
    max-height: calc(100vh - 24px);
    overflow-y: auto;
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

.full-text {
  font: 16px/1.5 Georgia, serif;
}

.inspector-actions {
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
