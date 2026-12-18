<script setup lang="ts">
import type { StoredCondition, StoredNode, StoryboardEntry } from '@cyberdeck/core'
import { useMessages } from '@cyberdeck/stage'
import { computed } from 'vue'
import { storyboardMessages } from '../i18n/storyboardMessages'
import { treeRows } from './storyboard/storyTree'

/**
 * A chapter read top to bottom, each condition opening one column per branch that join again at
 * its end: to check at a glance which scenes play on which path. Entries are those of the
 * storyboard, so that numbers, texts, focus and selection are the same in both views.
 */
const props = defineProps<{
    nodes: readonly StoredNode[]
    entriesById: ReadonlyMap<string, StoryboardEntry>
    focusedId: string | null
    selectedIds: ReadonlySet<string>
    /** The card whose text is open in the panel. */
    editingId: string | null
    unreachableIds: ReadonlySet<string>
    register: (entryId: string, element: unknown) => void
    speakerName: (speakerId: string | null) => string | null
    decisionName: (decisionId: string) => string
    conditionText: (condition: StoredCondition) => string
    branchColor: (branch: string) => string | undefined
}>()
const emit = defineEmits<{ pick: [entryId: string, event: MouseEvent] }>()
const text = useMessages(storyboardMessages)
const rows = computed(() => treeRows(props.nodes, { entriesById: props.entriesById, state: props, labels: props, words: text.value }))
</script>

<template>
    <ol class="sequence">
        <li
            v-for="row in rows"
            :key="row.id"
        >
            <div
                v-if="row.kind === 'loop'"
                class="condition"
            >
                <section
                    class="branch loop"
                    :style="{ '--branch-color': row.colour }"
                >
                    <header
                        :id="`entry-${row.id}`"
                        :ref="element => register(row.id, element)"
                        class="test"
                        :class="row.classes"
                        role="option"
                        :aria-selected="row.classes.selected"
                        @click="emit('pick', row.id, $event)"
                    >
                        {{ text.loopUntilBreak }}
                    </header>
                    <StoryTree
                        v-if="row.nodes.length > 0"
                        v-bind="props"
                        :nodes="row.nodes"
                        @pick="(entryId, event) => emit('pick', entryId, event)"
                    />
                    <p
                        v-else
                        class="nothing"
                    >{{ text.nothing }}</p>
                </section>
                <div
                    :id="`entry-${row.endId}`"
                    :ref="element => register(row.endId, element)"
                    class="join"
                    :class="row.endClasses"
                    @click="emit('pick', row.endId, $event)"
                >
                    {{ text.backToStart }}
                </div>
            </div>
            <div
                v-else-if="row.kind === 'condition'"
                class="condition"
            >
                <div class="branches">
                    <section
                        v-for="branch in row.branches"
                        :key="branch.key"
                        class="branch"
                        :style="{ '--branch-color': branch.colour }"
                    >
                        <header
                            :id="`entry-${branch.id}`"
                            :ref="element => register(branch.id, element)"
                            class="test"
                            :class="branch.classes"
                            role="option"
                            :aria-selected="branch.classes.selected"
                            @click="emit('pick', branch.id, $event)"
                        >
                            {{ branch.header }}
                        </header>
                        <StoryTree
                            v-if="branch.nodes.length > 0"
                            v-bind="props"
                            :nodes="branch.nodes"
                            @pick="(entryId, event) => emit('pick', entryId, event)"
                        />
                        <p
                            v-else
                            class="nothing"
                        >{{ text.nothing }}</p>
                    </section>
                </div>
                <div
                    :id="`entry-${row.endId}`"
                    :ref="element => register(row.endId, element)"
                    class="join"
                    :class="row.endClasses"
                    @click="emit('pick', row.endId, $event)"
                >
                    {{ text.blockEnd }}
                </div>
            </div>
            <div
                v-else
                :id="`entry-${row.id}`"
                :ref="element => register(row.id, element)"
                class="item"
                :class="[row.kind === 'marker' ? 'marker' : 'card', row.classes]"
                :style="{ '--branch-color': row.colour }"
                role="option"
                :aria-selected="row.classes.selected"
                @click="emit('pick', row.id, $event)"
            >
                <template v-if="row.kind === 'page'">
                    <span class="number">{{ row.number }}</span>
                    <span class="line">
                        <strong
                            v-if="row.speaker !== null"
                            class="speaker"
                        >{{ row.speaker }}</strong>{{ row.text }}
                    </span>
                    <span
                        v-if="row.staging > 0"
                        class="staging"
                    >◧ {{ row.staging }}</span>
                </template>
                <template v-else-if="row.kind === 'choice'">
                    <span class="number">{{ row.number }}</span>
                    <span
                        class="line"
                    ><strong class="speaker">{{ row.speaker }}</strong>{{ row.line }}</span>
                </template>
                <template v-else>
                    <span class="symbol">{{ row.symbol }}</span>
                    <span class="line">{{ row.text }}</span>
                </template>
            </div>
        </li>
    </ol>
</template>

<style scoped>
.sequence {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.condition {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.branches {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.branch {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-left: 10px;
  border-left: 3px solid var(--branch-color, var(--look-muted));
}

/*
 * The column's first item, empty and 200 pixels wide: the column shrinks with the board but never below
 * its widest item, so a block inside it never runs into the next.
 */
.branch::before {
  content: '';
  width: 200px;
  margin-bottom: -6px;
}

.test,
.join {
  align-self: flex-start;
  padding: 3px 10px;
  border: 1px solid var(--branch-color, var(--look-muted));
  /* Half a line's height: round at the ends on one line, yet holding its text when it runs to several. */
  border-radius: 12px;
  font-size: 13px;
  cursor: pointer;
}

.join {
  border-color: var(--look-muted);
  color: var(--look-soft);
}

.item {
  position: relative;
  display: flex;
  align-items: baseline;
  gap: 8px;
  box-sizing: border-box;
  max-width: 420px;
  padding: 6px 10px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-left: 3px solid var(--branch-color, var(--look-border-colour));
  border-radius: 6px;
  background: var(--look-surface);
  cursor: pointer;
}

.item.marker {
  padding: 2px 10px;
  /* Half a line's height: round at the ends on one line, yet holding its text when it runs to several. */
  border-radius: 12px;
  border-left-width: 1px;
  font-size: 13px;
  color: var(--look-soft);
}

.number {
  min-width: 2.5em;
  font-size: 12px;
  font-weight: 700;
  color: var(--branch-color, var(--look-muted));
}

.line {
  overflow: hidden;
  display: -webkit-box;
  font: 14px/1.4 Georgia, serif;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

/* Names as on the grid's cards, apart from the text they speak. */
.speaker {
  margin-right: 0.5em;
  font: 600 13px/1.4 var(--look-font);
}

.marker .line {
  font: inherit;
}

.staging {
  font-size: 12px;
  color: var(--look-muted);
  white-space: nowrap;
}

.symbol {
  color: var(--look-accent);
}

.nothing {
  margin: 0;
  font-size: 13px;
  font-style: italic;
  color: var(--look-muted);
}

.focused {
  outline: 2px solid var(--look-focus);
  outline-offset: 2px;
}

.item.editing {
  border-color: var(--look-gold);
  box-shadow: inset 3px 0 0 var(--look-gold);
}

.item.selected {
  background: var(--look-accent-fill);
  border-color: var(--look-accent);
}

.unreachable {
  opacity: 0.55;
  border-style: dashed;
  border-color: var(--look-error);
}
</style>
