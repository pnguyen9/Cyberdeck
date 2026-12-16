<script setup lang="ts">
import type { NameKind } from '@cyberdeck/core'
import { useMessages } from '@cyberdeck/stage'
import { computed, ref } from 'vue'
import { commonMessages } from '../i18n/commonMessages'
import { indexMessages } from '../i18n/indexMessages'
import { storyboardMessages } from '../i18n/storyboardMessages'
import type { ShortcutId } from '../shortcuts/shortcuts'
import { addPageLabel, inspectorContent } from './storyboard/storyboardInspector'
import type { AddPlace, BlockElement, EditableEntry } from './storyboard/useStoryboardBoard'
import type { NameInView, StoryboardLabels } from './storyboard/useStoryboardLabels'

/**
 * The panel beside the board: the question about changes not saved, the edit open or what the focus is
 * on, the selection's size, the hint, the names in view, and what can be done from there.
 */
const props = defineProps<{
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
    /** Where the page the add button writes goes. */
    addPlace: AddPlace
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
const content = computed(() => inspectorContent(props, {
    words: text.value,
    pageCount: count => common.value.pageCount(count),
    labels: props.labels,
    keysOf: props.keysOf,
}))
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
        <template v-else-if="content.kind === 'page'">
            <h3>{{ content.heading }}</h3>
            <p
                v-if="content.speaker !== null"
                class="speaker"
            >{{ content.speaker }}</p>
            <p class="full-text">{{ content.text }}</p>
            <template v-if="content.staging.length > 0">
                <h4>{{ text.staging }}</h4>
                <ul>
                    <li
                        v-for="line in content.staging"
                        :key="line"
                    >{{ line }}</li>
                </ul>
            </template>
        </template>
        <template v-else-if="content.kind === 'choice'">
            <h3>{{ content.heading }}</h3>
            <p
                v-if="content.timeToPick !== null"
                class="muted"
            >{{ content.timeToPick }}</p>
            <ul>
                <li
                    v-for="option in content.options"
                    :key="option.id"
                >
                    {{ option.line }}<span
                        v-if="option.condition !== null"
                        class="muted"
                    >{{ option.condition }}</span><span
                        v-if="option.timeout !== null"
                        class="muted"
                    >{{ option.timeout }}</span>
                </li>
            </ul>
        </template>
        <template v-else-if="content.kind === 'definition'">
            <h3>{{ text.declaredHere }}</h3>
            <p class="full-text">{{ content.text }}</p>
            <p class="muted">{{ text.definitionHelp }}</p>
            <button
                class="button small"
                @click="emit('moveToDefinitions', content.nodeId)"
            >{{ text.moveToDefinitions }}</button>
        </template>
        <template v-else-if="content.kind === 'play'">
            <p class="muted">{{ content.line }}</p>
            <button
                class="button small"
                @click="emit('openScene', content.sceneId)"
            >{{ text.openScene }}</button>
        </template>
        <template v-else-if="content.kind === 'loop'">
            <h3>{{ content.heading }}</h3>
            <p class="muted">{{ text.loopHelp }}</p>
            <p
                v-if="content.isEndless"
                class="warning"
            >{{ text.endlessLoop }}</p>
            <p class="muted">{{ content.how }}</p>
        </template>
        <template v-else-if="content.kind === 'condition'">
            <h3>{{ content.heading }}</h3>
            <ul>
                <li
                    v-for="branch in content.branches"
                    :key="branch.key"
                >{{ branch.line }}</li>
            </ul>
            <p
                v-if="content.endingNote !== null"
                class="muted"
            >{{ content.endingNote }}</p>
            <p class="muted">{{ content.how }}</p>
        </template>
        <p
            v-else
            class="muted"
        >{{ content.line }}</p>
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
            >{{ addPageLabel(addPlace, text) }} <kbd>{{ keysOf('addPage') }}</kbd></button>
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
