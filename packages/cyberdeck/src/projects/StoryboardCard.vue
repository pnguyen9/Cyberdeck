<script setup lang="ts">
import StoryboardMark from './StoryboardMark.vue'
import type { CardFace } from './storyboard/cardText'

/**
 * What an element of the grid shows inside its frame: a page, a choice, a marker, or a block, as one
 * stacked card or open on its branches. Its parts are the frame's own, so that the frame lays them out.
 */
defineProps<{ face: CardFace }>()
</script>

<template>
    <template v-if="face.kind === 'page'">
        <span class="number">{{ face.number }}</span>
        <span
            v-if="face.speaker !== null"
            class="speaker"
        >{{ face.speaker }}</span>
        <span class="text">{{ face.text }}</span>
        <span
            v-if="face.staging !== null"
            class="staging"
        >{{ face.staging }}</span>
    </template>
    <template v-else-if="face.kind === 'choice'">
        <span class="number">{{ face.number }}</span>
        <span class="speaker">{{ face.heading }}</span>
        <span
            v-for="option in face.options.shown"
            :key="option.id"
            class="option"
            :title="option.hint"
        >{{ option.symbol }} {{ option.text }}<span
            v-if="option.condition !== null"
            class="option-condition"
        > · {{ option.condition }}</span></span>
        <span
            v-if="face.options.more !== null"
            class="option more-options"
        >{{ face.options.more }}</span>
    </template>
    <template v-else-if="face.kind === 'marker'">
        <span class="marker-kind">{{ face.symbol }}</span>
        {{ face.text }}
    </template>

    <template v-else-if="face.kind === 'stack'">
        <span class="number">{{ face.numbers }}</span>
        <span class="speaker">{{ face.title }}</span>
        <span class="text">{{ face.text }}</span>
        <span class="summary">
            {{ face.summary }}
            <StoryboardMark
                v-for="mark in face.marks"
                :key="mark.text"
                :kind="mark.kind"
            >{{ mark.text }}</StoryboardMark>
        </span>
    </template>
    <template v-else>
        <span class="block-title">
            {{ face.title }}
            <span class="block-numbers">{{ face.numbers }}</span>
            <StoryboardMark
                v-for="mark in face.marks"
                :key="mark.text"
                :kind="mark.kind"
            >{{ mark.text }}</StoryboardMark>
        </span>
        <span
            v-for="route in face.routes"
            :key="route.key"
            class="route"
            :style="{ '--branch-color': route.colour }"
        >
            <span
                v-if="route.name !== null"
                class="route-name"
            >{{ route.name }}</span>
            <span
                v-if="route.empty !== null"
                class="mini empty"
            >{{ route.empty }}</span>
            <span
                v-for="mini in route.minis"
                :key="mini.id"
                class="mini"
                :class="[mini.kind, { unreachable: mini.isUnreachable }]"
            >
                <template v-if="mini.number !== null"><strong>{{ mini.number }}</strong>
                    {{ mini.text }}</template>
                <template v-else>{{ mini.text }}</template>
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
