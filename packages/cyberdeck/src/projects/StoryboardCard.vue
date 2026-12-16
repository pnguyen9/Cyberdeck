<script setup lang="ts">
import { MARKER_SYMBOLS } from './markerSymbols'
import type { LevelElement, StoredCondition } from '@cyberdeck/core'
import { useMessages } from '@cyberdeck/stage'
import { computed } from 'vue'
import { commonMessages } from '../i18n/commonMessages'
import { storyboardMessages } from '../i18n/storyboardMessages'
import StoryboardMark from './StoryboardMark.vue'
import { cardOptions, endingMark, stagingCount, unreachableMark } from './storyboard/cardText'

/**
 * What an element of the grid shows inside its frame: a page, a choice, a marker, or a block, as one
 * stacked card or open on its branches. Its parts are the frame's own, so that the frame lays them out.
 */
const props = defineProps<{
    element: LevelElement
    branchColor: (branch: string) => string | undefined
    speakerName: (speakerId: string | null) => string | null
    decisionName: (decisionId: string) => string
    conditionText: (condition: StoredCondition) => string
}>()

const text = useMessages(storyboardMessages)
const common = useMessages(commonMessages)
const routeCount = (element: Extract<LevelElement, { kind: 'block' }>) => element.branches.length
/** A choice card's options, as many as it has room for. */
const choiceOptions = computed(() => {
    const { element } = props

    return element.kind === 'entry' && element.entry.type === 'card' && element.entry.node.type === 'choice'
        ? cardOptions(element.entry.node.options, props.conditionText, text.value)
        : null
})
</script>

<template>
    <template v-if="element.kind === 'entry' && element.entry.type === 'card' && element.entry.node.type === 'page'">
        <span class="number">{{ element.entry.number }}</span>
        <span
            v-if="speakerName(element.entry.node.speakerId) !== null"
            class="speaker"
        >{{ speakerName(element.entry.node.speakerId) }}</span>
        <span class="text">{{ element.entry.node.text }}</span>
        <span
            v-if="stagingCount(element.entry.node) > 0"
            class="staging"
        >◧ {{ stagingCount(element.entry.node) }}</span>
    </template>
    <template v-else-if="element.kind === 'entry' && element.entry.type === 'card' && element.entry.node.type === 'choice'">
        <span class="number">{{ element.entry.number }}</span>
        <span class="speaker">{{ text.choiceOf(decisionName(element.entry.node.decisionId)) }}<template
            v-if="element.entry.node.timeLimitMs !== undefined"
        > · ⏱</template></span>
        <template v-if="choiceOptions !== null">
            <span
                v-for="option in choiceOptions.shown"
                :key="option.id"
                class="option"
                :title="option.hint"
            >{{ option.timeout ? '⏱' : '›' }} {{ option.text }}<span
                v-if="option.condition !== null"
                class="option-condition"
            > · {{ option.condition }}</span></span>
            <span
                v-if="choiceOptions.more !== null"
                class="option more-options"
            >{{ choiceOptions.more }}</span>
        </template>
    </template>
    <template v-else-if="element.kind === 'entry'">
        <span class="marker-kind">{{ MARKER_SYMBOLS[element.entry.node.type] }}</span>
        {{ element.entry.type === 'marker' ? element.entry.text : '' }}
    </template>

    <template v-else-if="element.isCollapsed">
        <span class="number">{{ element.numbers }}</span>
        <span class="speaker">{{ element.node.type === 'loop' ? text.collapsedLoop : text.collapsedBranches }}</span>
        <span class="text">{{ element.branches[0]?.text }}</span>
        <span class="summary">
            <template
                v-if="element.node.type === 'condition'"
            >{{ text.routes(routeCount(element)) }} · </template>{{ common.pageCount(element.pageCount) }}
            <StoryboardMark
                v-if="element.isEndless"
                kind="unreachable"
            >{{ text.neverStops }}</StoryboardMark>
            <StoryboardMark
                v-if="endingMark(element, text) !== null"
                kind="ending"
            >{{ endingMark(element, text) }}</StoryboardMark>
            <StoryboardMark
                v-if="unreachableMark(element, text) !== null"
                kind="unreachable"
            >{{ unreachableMark(element, text) }}</StoryboardMark>
        </span>
    </template>
    <template v-else>
        <span class="block-title">
            {{ element.node.type === 'loop' ? text.loop : text.block(element.branches[0]?.text ?? '') }}
            <span class="block-numbers">{{ element.numbers }}</span>
            <StoryboardMark
                v-if="element.isEndless"
                kind="unreachable"
            >{{ text.neverStops }}</StoryboardMark>
            <StoryboardMark
                v-if="endingMark(element, text) !== null"
                kind="ending"
            >{{ endingMark(element, text) }}</StoryboardMark>
            <StoryboardMark
                v-if="unreachableMark(element, text) !== null"
                kind="unreachable"
            >{{ unreachableMark(element, text) }}</StoryboardMark>
        </span>
        <span
            v-for="branch in element.branches"
            :key="branch.containerId ?? ''"
            class="route"
            :style="{ '--branch-color': branchColor(branch.branch) }"
        >
            <span
                v-if="element.node.type === 'condition'"
                class="route-name"
            >{{ branch.text }}<template v-if="branch.stops"> ★</template></span>
            <span
                v-if="branch.elements.length === 0"
                class="mini empty"
            >{{ text.nothing }}</span>
            <span
                v-for="inner in branch.elements"
                :key="inner.id"
                class="mini"
                :class="[inner.kind === 'block' ? 'nested' : inner.entry.type, { unreachable: inner.isUnreachable }]"
            >
                <template v-if="inner.kind === 'block'">◆ {{ inner.pageCount }}</template>
                <template v-else-if="inner.entry.type === 'card'"><strong>{{ inner.entry.number }}</strong>
                    {{ inner.entry.node.type === 'page' ? inner.entry.node.text : text.choice }}</template>
                <template v-else>{{ MARKER_SYMBOLS[inner.entry.node.type] }} {{ inner.entry.text }}</template>
            </span>
        </span>
    </template>
</template>

<style scoped>
.block-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--look-amber);
}

.block-numbers {
  font-weight: 400;
  color: var(--look-muted);
}

.route {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 6px;
  padding-left: 8px;
  border-left: 3px solid var(--branch-color, var(--look-muted));
}

.route-name {
  font-size: 12px;
  color: var(--branch-color, var(--look-soft));
}

.mini {
  max-width: 150px;
  padding: 1px 6px;
  overflow: hidden;
  border-radius: 4px;
  background: var(--look-ground);
  font: 12px/1.4 Georgia, serif;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.mini.marker,
.mini.nested,
.mini.empty {
  font-family: var(--look-font);
  color: var(--look-muted);
}

.summary {
  display: flex;
  flex-direction: column;
  margin-top: auto;
  font-size: 12px;
  color: var(--look-amber);
}

.block-title .ending-mark,
.block-title .unreachable-mark {
  margin-left: 6px;
}

.mini.unreachable {
  opacity: 0.55;
  text-decoration: line-through;
  text-decoration-color: var(--look-error);
}

.number {
  font-size: 12px;
  font-weight: 700;
  color: var(--branch-color, var(--look-muted));
}

.speaker {
  font-size: 13px;
  font-weight: 600;
}

.text {
  display: -webkit-box;
  overflow: hidden;
  font: 13px/1.35 Georgia, serif;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
}

.option-condition {
  color: var(--look-muted);
}

.number,
.speaker,
.option {
  flex-shrink: 0;
}

.more-options {
  color: var(--look-muted);
}

.option {
  font-size: 12px;
  color: var(--look-text-soft);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.staging {
  position: absolute;
  right: 8px;
  top: 6px;
  font-size: 12px;
  color: var(--look-muted);
}

.marker-kind {
  color: var(--look-accent);
}
</style>
