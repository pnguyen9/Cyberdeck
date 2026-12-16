<script setup lang="ts">
import type { StoredCondition, StoryboardLevel } from '@cyberdeck/core'
import { useMessages } from '@cyberdeck/stage'
import { storyboardMessages } from '../i18n/storyboardMessages'
import { emptyLaneId } from './gridSelection'
import StoryboardCard from './StoryboardCard.vue'
import StoryboardMark from './StoryboardMark.vue'

/**
 * One level of the storyboard. It is either the chapter's pages and markers, with each condition as
 * one block, or the branches of the block entered, as lanes. A small block shows its branches inside
 * its frame. A block holding more pages than the limit is a single card, stacked so as not to pass
 * for a page. This component only draws: what clicks and drops mean is the storyboard's business.
 */
const props = defineProps<{
    level: StoryboardLevel
    chapterTitle: string
    focusedId: string | null
    selectedIds: ReadonlySet<string>
    /** The card whose text is open in the panel. */
    editingId: string | null
    cutIds: ReadonlySet<string>
    dropTarget: { elementId: string; side: 'before' | 'after' } | null
    register: (elementId: string, element: unknown) => void
    branchColor: (branch: string) => string | undefined
    speakerName: (speakerId: string | null) => string | null
    decisionName: (decisionId: string) => string
    conditionText: (condition: StoredCondition) => string
}>()
const emit = defineEmits<{
    pick: [elementId: string, event: MouseEvent]
    open: [elementId: string]
    dragStart: [elementId: string, event: DragEvent]
    dragOver: [elementId: string, event: DragEvent]
    drop: []
    dragEnd: []
    /** Shows the level of a block of the path, or the chapter's for null. */
    goTo: [blockId: string | null]
    /** Something dragged was dropped on an entry of the path: it goes out to that level. */
    dropOnPath: [pathIndex: number]
}>()

const stateClasses = (elementId: string) => ({
    focused: elementId === props.focusedId,
    selected: props.selectedIds.has(elementId),
    editing: elementId === props.editingId,
    cut: props.cutIds.has(elementId),
    'drop-before': props.dropTarget?.elementId === elementId && props.dropTarget.side === 'before',
    'drop-after': props.dropTarget?.elementId === elementId && props.dropTarget.side === 'after',
})
const text = useMessages(storyboardMessages)

/** Something dropped on the path's entry at `index` goes out to that level; the last entry is the level shown. */
function dropOnPathEntry(index: number) {
    if (index < props.level.path.length - 1) {
        emit('dropOnPath', index + 1)
    }
}
</script>

<template>
    <div class="grid">
        <nav
            v-if="level.path.length > 0"
            class="path"
            :aria-label="text.blocksEntered"
        >
            <button
                class="path-entry"
                @click="emit('goTo', null)"
                @dragover.prevent.stop
                @drop.prevent.stop="emit('dropOnPath', 0)"
            >{{ chapterTitle }}</button>
            <template
                v-for="(entry, index) in level.path"
                :key="entry.id"
            >
                <span class="separator">›</span>
                <button
                    class="path-entry"
                    :class="{ current: index === level.path.length - 1 }"
                    @click="emit('goTo', entry.id)"
                    @dragover.prevent.stop
                    @drop.prevent.stop="dropOnPathEntry(index)"
                >
                    {{ entry.kind === 'loop' ? text.loop : text.block(entry.text) }}
                </button>
            </template>
        </nav>

        <section
            v-for="(lane, laneIndex) in level.lanes"
            :key="lane.containerId ?? 'chapter'"
            :data-lane="laneIndex"
            class="lane"
            :class="{ titled: lane.text !== null }"
            :style="{ '--branch-color': branchColor(lane.branch) }"
        >
            <h3
                v-if="lane.text !== null"
                class="lane-title"
            >{{ lane.text }}<StoryboardMark
                v-if="lane.stops"
                kind="ending"
            >{{ ` ${text.laneEnds}` }}</StoryboardMark></h3>
            <div class="elements">
                <div
                    v-if="lane.elements.length === 0"
                    :id="`element-${emptyLaneId(lane.containerId)}`"
                    :ref="element => register(emptyLaneId(lane.containerId), element)"
                    class="element empty-lane"
                    :class="stateClasses(emptyLaneId(lane.containerId))"
                    role="option"
                    @click="emit('pick', emptyLaneId(lane.containerId), $event)"
                    @dragover.prevent.stop="emit('dragOver', emptyLaneId(lane.containerId), $event)"
                    @drop.prevent.stop="emit('drop')"
                >
                    {{ text.nothingHereYet }}
                </div>
                <div
                    v-for="element in lane.elements"
                    :id="`element-${element.id}`"
                    :key="element.id"
                    :ref="domElement => register(element.id, domElement)"
                    class="element"
                    :class="[
                        element.kind === 'block' ? ['block', { collapsed: element.isCollapsed }] : element.entry.type,
                        stateClasses(element.id),
                        { unreachable: element.isUnreachable },
                    ]"
                    :title="element.isUnreachable ? text.unreachedTitle : undefined"
                    :style="{ '--branch-color': branchColor(element.kind === 'entry' ? element.entry.branch : lane.branch) }"
                    role="option"
                    :aria-selected="selectedIds.has(element.id)"
                    draggable="true"
                    @click="emit('pick', element.id, $event)"
                    @dblclick="emit('open', element.id)"
                    @dragstart="emit('dragStart', element.id, $event)"
                    @dragover.prevent.stop="emit('dragOver', element.id, $event)"
                    @drop.prevent.stop="emit('drop')"
                    @dragend="emit('dragEnd')"
                >
                    <StoryboardCard
                        :element="element"
                        :branch-color="branchColor"
                        :speaker-name="speakerName"
                        :decision-name="decisionName"
                        :condition-text="conditionText"
                    />
                </div>
            </div>
        </section>
    </div>
</template>

<style scoped>
.grid {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.path {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font-size: 14px;
}

.path-entry {
  padding: 2px 8px;
  border: 1px dashed transparent;
  border-radius: 6px;
  background: none;
  font: inherit;
  color: var(--look-accent);
  cursor: pointer;
}

.path-entry.current {
  color: var(--look-text);
  cursor: default;
}

.path-entry:hover:not(.current) {
  border-color: var(--look-accent);
}

.separator {
  color: var(--look-muted);
}

.lane.titled {
  padding-left: 10px;
  border-left: 3px solid var(--branch-color, var(--look-muted));
}

.lane-title {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--branch-color, var(--look-soft));
}

.elements {
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 12px 10px;
}

.element {
  position: relative;
  box-sizing: border-box;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 6px;
  background: var(--look-surface);
  cursor: pointer;
  user-select: none;
}

.element.card,
.element.block.collapsed {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 168px;
  height: 112px;
  padding: 8px 10px 8px 12px;
  overflow: hidden;
  border-left: 4px solid var(--branch-color, var(--look-border-colour));
}

.element.marker {
  display: flex;
  align-items: center;
  gap: 6px;
  align-self: center;
  max-width: 220px;
  padding: 4px 10px;
  /* Half a line's height: round at the ends on one line, yet holding its text when it runs to several. */
  border-radius: 12px;
  font-size: 13px;
  color: var(--look-soft);
  overflow-wrap: anywhere;
}

/* A block as one card: a stack, so that it never passes for a page. */
.element.block.collapsed {
  border-color: var(--look-amber);
  box-shadow:
    4px 4px 0 -1px var(--look-surface),
    4px 4px 0 0 var(--look-amber),
    8px 8px 0 -1px var(--look-surface),
    8px 8px 0 0 color-mix(in srgb, var(--look-amber) 50%, transparent);
  margin-right: 8px;
}

.element.block:not(.collapsed) {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 520px;
  padding: 8px 10px;
  border: 1px dashed var(--look-amber);
}

/* Never reached: faded and hatched, so that it reads as a mistake to fix rather than a choice. */
.element.unreachable {
  opacity: 0.55;
  border-style: dashed;
  border-color: var(--look-error);
  background-image: repeating-linear-gradient(135deg, transparent 0 8px, color-mix(in srgb, var(--look-error) 8%, transparent) 8px 16px);
}

.empty-lane {
  padding: 10px 14px;
  border-style: dashed;
  font-size: 13px;
  color: var(--look-muted);
}

.element.focused {
  outline: 2px solid var(--look-focus);
  outline-offset: 2px;
}

/* The card being edited, wherever the focus goes meanwhile: marked in its corner, inside it. */
.element.editing::after {
  content: '✎';
  position: absolute;
  right: 6px;
  bottom: 6px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--look-gold);
  font-size: 12px;
  color: var(--look-ground);
}

.element.editing {
  border-color: var(--look-gold);
}

.element.selected {
  background: var(--look-accent-fill);
  border-color: var(--look-accent);
}

.element.cut {
  opacity: 0.45;
}

.element.drop-before::before,
.element.drop-after::after {
  content: '';
  position: absolute;
  top: -4px;
  bottom: -4px;
  width: 3px;
  border-radius: 2px;
  background: var(--look-accent);
}

.element.drop-before::before {
  left: -8px;
}

.element.drop-after::after {
  right: -8px;
}
</style>
