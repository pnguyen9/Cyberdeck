<script setup lang="ts">
import { renderedElements, useLocale, useObservedSize } from '@cyberdeck/stage'
import { useTemplateRef } from 'vue'
import { storyWords } from '../i18n/storyWords'
import { useEditorSurroundings } from './editorSurroundings'
import { useProjectModel } from './session/projectModel'
import { useStoryGraph } from './useStoryGraph'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

/**
 * The whole story as a map: drag it to move around, the wheel to zoom, a click on a box to select it.
 * A box reached with Tab is brought into view; Enter or Space selects it.
 * The panel opens the card in the storyboard, and adds a branch, an option, or moves a branch.
 */
const emit = defineEmits<{
    open: [documentId: string, nodeId: string | null]
    addBranch: [documentId: string, conditionId: string]
    addOption: [documentId: string, choiceId: string]
    moveBranch: [documentId: string, conditionId: string, branchId: string, step: -1 | 1]
}>()
const text = useCyberdeckMessages('storyboard')
const common = useCyberdeckMessages('common')
const locale = useLocale()
const viewportElement = useTemplateRef<HTMLElement>('viewport')
const openButton = useTemplateRef<HTMLButtonElement>('openButton')
const boxes = renderedElements(SVGElement)
const { storyGraphScreen, storyGraphPointer: pointer } = useEditorSurroundings()

const storyGraph = useStoryGraph({
    ...useProjectModel(),
    words: () => storyWords[locale.value],
    messages: () => text.value,
    common: () => common.value,
    size: useObservedSize(viewportElement),
    screen: storyGraphScreen({
        viewport: () => viewportElement.value,
        panelButton: () => openButton.value,
        box: boxId => boxes.get(boxId),
    }),
})
const { drawnBoxes, edgePaths, zoom, pan, selectedId, selected, movableBranch } = storyGraph

function onPointerDown(event: PointerEvent) {
    storyGraph.pressAt(pointer.pagePoint(event), pointer.boxUnder(event))
    pointer.capture(event)
}

function onKeydown(event: KeyboardEvent) {
    if (storyGraph.pressKey(event.key)) {
        event.preventDefault()
    }
}
</script>

<template>
    <div class="graph-view">
        <div
            ref="viewport"
            class="graph-viewport"
            tabindex="0"
            @keydown="onKeydown"
            @pointerdown="onPointerDown"
            @pointermove="storyGraph.dragTo(pointer.pagePoint($event))"
            @pointerup="storyGraph.release()"
            @wheel.prevent="storyGraph.wheelAt(pointer.pagePoint($event), $event.deltaY)"
        >
            <svg
                class="graph"
                :aria-label="text.graph"
            >
                <defs>
                    <marker
                        id="graph-arrow"
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="7"
                        markerHeight="7"
                        orient="auto-start-reverse"
                    >
                        <path
                            d="M 0 0 L 10 5 L 0 10 z"
                            style="fill: var(--look-line)"
                        />
                    </marker>
                </defs>
                <g :transform="`translate(${pan.x} ${pan.y}) scale(${zoom})`">
                    <path
                        v-for="(edge, edgeIndex) in edgePaths"
                        :key="edgeIndex"
                        :d="edge.path"
                        class="edge"
                        :class="edge.kind"
                        marker-end="url(#graph-arrow)"
                    />
                    <g
                        v-for="box in drawnBoxes"
                        :key="box.id"
                        :ref="element => boxes.keep(box.id, element)"
                        :data-box="box.id"
                        class="box"
                        :class="[box.kind, { selected: box.id === selectedId }]"
                        tabindex="0"
                        role="button"
                        :aria-label="box.name"
                        :aria-pressed="box.id === selectedId"
                        @focus="storyGraph.bringIntoView(box)"
                        @keydown.enter.stop.prevent="storyGraph.selectFromKeyboard(box)"
                        @keydown.space.stop.prevent="storyGraph.selectFromKeyboard(box)"
                    >
                        <rect
                            :x="box.x"
                            :y="box.y"
                            :width="box.width"
                            :height="box.height"
                            rx="8"
                        />
                        <text
                            :x="box.texts.label.x"
                            :y="box.texts.label.y"
                            class="label"
                        >{{ box.texts.label.text }}</text>
                        <text
                            v-for="(line, lineIndex) in box.texts.lines"
                            :key="lineIndex"
                            :x="line.x"
                            :y="line.y"
                            class="line"
                        >{{ line.text }}</text>
                    </g>
                </g>
            </svg>
            <p class="muted graph-help">{{ text.graphHelp }}</p>
        </div>
        <aside
            v-if="selected !== null"
            class="graph-panel"
            @keydown.esc.stop="storyGraph.backToBox()"
        >
            <h3>{{ selected.label }}</h3>
            <p
                v-for="(line, lineIndex) in selected.lines"
                :key="lineIndex"
                class="muted"
            >{{ line }}</p>
            <div class="actions">
                <button
                    ref="openButton"
                    class="button small primary"
                    @click="emit('open', selected.documentId, selected.nodeId)"
                >{{ text.graphOpen }}</button>
                <button
                    v-if="selected.kind === 'fork'"
                    class="button small"
                    @click="emit('addBranch', selected.documentId, selected.nodeId ?? '')"
                >{{ text.graphAddBranch }}</button>
                <button
                    v-if="selected.kind === 'choice'"
                    class="button small"
                    @click="emit('addOption', selected.documentId, selected.nodeId ?? '')"
                >{{ text.graphAddOption }}</button>
                <template v-if="movableBranch !== null">
                    <button
                        class="button small"
                        @click="emit('moveBranch', selected.documentId, movableBranch.conditionId, movableBranch.branchId, -1)"
                    >{{ text.graphBranchLeft }}</button>
                    <button
                        class="button small"
                        @click="emit('moveBranch', selected.documentId, movableBranch.conditionId, movableBranch.branchId, 1)"
                    >{{ text.graphBranchRight }}</button>
                </template>
            </div>
        </aside>
    </div>
</template>

<style scoped>
.graph-view {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16px;
}

.graph-viewport {
  position: relative;
  height: 70vh;
  overflow: hidden;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 8px;
  background: var(--look-ground);
  cursor: grab;
  touch-action: none;
}

.graph-viewport:active {
  cursor: grabbing;
}

.graph {
  width: 100%;
  height: 100%;
  user-select: none;
}

.graph-help {
  position: absolute;
  left: 12px;
  bottom: 8px;
  margin: 0;
  padding: 2px 8px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--look-ground) 90%, transparent);
  font-size: 12px;
  pointer-events: none;
}

.edge {
  fill: none;
  stroke: var(--look-line);
  stroke-width: 1.5;
}

.edge.back {
  stroke: var(--look-amber);
  stroke-dasharray: 4 4;
}

.edge.play {
  stroke: var(--look-violet);
  stroke-dasharray: 6 5;
}

.box rect {
  fill: var(--look-surface);
  stroke: var(--look-border-colour);
}

.box {
  cursor: pointer;
}

.box .label {
  font: 600 14px var(--look-font);
  fill: var(--look-text);
}

.box .line {
  font: 13px var(--look-font);
  fill: var(--look-soft);
}

.box.chapter rect,
.box.scene rect {
  fill: var(--look-accent-fill);
  stroke: var(--look-accent);
}

.box.scene rect {
  stroke: var(--look-violet);
}

.box.fork rect,
.box.branch rect {
  fill: color-mix(in srgb, var(--look-violet) 10%, var(--look-ground));
  stroke: color-mix(in srgb, var(--look-violet) 53%, transparent);
}

.box.loop rect {
  fill: color-mix(in srgb, var(--look-amber) 4%, transparent);
  stroke: color-mix(in srgb, var(--look-amber) 40%, transparent);
}

.box.ending rect {
  fill: var(--look-amber-fill);
  stroke: var(--look-amber);
}

.box.choice rect {
  stroke: var(--look-teal);
}

.box.walk rect,
.box.wayOut rect {
  fill: color-mix(in srgb, var(--look-lime) 10%, var(--look-ground));
  stroke: color-mix(in srgb, var(--look-lime) 60%, transparent);
}

.box:focus-visible {
  outline: none;
}

.box:focus-visible rect {
  stroke: var(--look-text);
  stroke-width: 2;
}

.graph-viewport:focus-visible {
  outline: 2px solid var(--look-focus);
}

.box.selected rect {
  stroke: var(--look-accent);
  stroke-width: 3;
}

.graph-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 280px;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--look-surface);
}

.graph-panel h3,
.graph-panel p {
  margin: 0;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
