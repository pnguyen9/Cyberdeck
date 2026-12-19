import type { StoryWords } from '@cyberdeck/core'
import type { ElementSize } from '@cyberdeck/stage'
import { computed, nextTick, readonly, ref, type Ref } from 'vue'
import type { ProjectModel } from './session/projectModel'
import { boxName, boxTexts, layOutStoryGraph, type GraphBox, type GraphWords } from './storyGraph'
import { useMapViewport, type ViewportPoint } from './useMapViewport'
import type { Messages } from '../i18n/messages'

/** The story's map as drawn: its viewport, its boxes and the panel of the box selected. */
export interface StoryGraphScreen {
    /** Where a point of the page lies in the viewport's own pixels; null while the viewport is not drawn. */
    viewportPoint: (pagePoint: ViewportPoint) => ViewportPoint | null
    /** Moves the focus to the first button of the selected box's panel. */
    focusPanel: () => void
    focusBox: (boxId: string) => void
}

/** The elements of the story's map the focus goes to, once the view has drawn them. */
export interface StoryGraphElements {
    viewport: () => HTMLElement | null
    /** The first button of the selected box's panel. */
    panelButton: () => HTMLElement | null
    box: (boxId: string) => SVGElement | undefined
}

/** Makes the story's map's screen over the view's elements. */
export type StoryGraphScreenFactory = (elements: StoryGraphElements) => StoryGraphScreen

/** A pointer on the story's map as the map reads it, from the view's events. */
export interface StoryGraphPointer {
    /** Where the pointer is, in the page's pixels. */
    pagePoint: (event: MouseEvent) => ViewportPoint
    /** The id of the box the pointer is on, null on the map's ground. */
    boxUnder: (event: PointerEvent) => string | null
    /** Keeps the pointer's events on the element listening, so the release lands there wherever it ends. */
    capture: (event: PointerEvent) => void
}

export interface StoryGraphDependencies extends Pick<ProjectModel, 'project' | 'chapters' | 'scenes'> {
    words: () => StoryWords
    messages: () => Pick<Messages['storyboard'], 'graphOnlyIf' | 'graphChoice' | 'graphWalk'>
    common: () => Pick<Messages['common'], 'pageCount'>
    /** The viewport's size, null until it is measured. */
    size: Readonly<Ref<ElementSize | null>>
    screen: StoryGraphScreen
}

/** The block and branch of a branch the panel may move, left or right. */
export interface MovableBranch {
    conditionId: string
    branchId: string
}

/** The words of the map's boxes, in the story's language. */
function graphWordsOf(
    words: StoryWords,
    messages: ReturnType<StoryGraphDependencies['messages']>,
    common: ReturnType<StoryGraphDependencies['common']>,
): GraphWords {
    return {
        ...words,
        pages: count => common.pageCount({ count }),
        onlyIf: condition => messages.graphOnlyIf({ condition }),
        // The script's own words, `[if: …]`, `[else if: …]` and `[else]`, the same in every language.
        otherwise: 'else',
        elseIf: condition => `else if ${condition}`,
        ifCondition: condition => `if ${condition}`,
        choice: decision => messages.graphChoice({ decision }),
        walk: dungeon => messages.graphWalk({ dungeon }),
        // The script's own words, `[at D: way out = Drain]`, the same in every language.
        wayOut: value => `way out = ${value}`,
    }
}

/** The path drawn through `points`, in order, as an SVG path's `d`. */
export function pathThrough(points: readonly ViewportPoint[]): string {
    return points.map((point, index) => `${index === 0 ? 'M' : 'L'}${String(point.x)},${String(point.y)}`).join(' ')
}

/**
 * The whole story as a map: its boxes and lines, where it sits in its viewport, and the box selected.
 * A press on a box selects it once released without moving; a press anywhere then dragged moves the
 * map. A box selected from the keyboard moves the focus to its panel, and Esc in the panel goes back
 * to the box.
 */
export function useStoryGraph(dependencies: StoryGraphDependencies) {
    const { project, chapters, scenes, words, messages, common, size, screen } = dependencies
    const graph = computed(() => layOutStoryGraph(project.value, chapters.value, scenes.value, graphWordsOf(words(), messages(), common())))
    /** The boxes with their texts placed and their names for screen readers, as drawn. */
    const drawnBoxes = computed(() => graph.value.boxes.map(box => ({ ...box, texts: boxTexts(box), name: boxName(box) })))
    const edgePaths = computed(() => graph.value.edges.map(edge => ({ kind: edge.kind, path: pathThrough(edge.points) })))
    const mapViewport = useMapViewport(size, () => graph.value.width)
    const selectedId = ref<string | null>(null)
    const selected = computed(() => graph.value.boxes.find(box => box.id === selectedId.value) ?? null)
    /** The box the panel was reached from with the keyboard, which Esc goes back to. */
    let keyboardBoxId: string | null = null

    /** The selected box when it is a branch the panel may move: an `[else]` stays last. */
    const movableBranch = computed((): MovableBranch | null => {
        const box = selected.value

        if (box?.kind !== 'branch' || box.conditionId === undefined || box.branchId === undefined || box.isElse === true) {
            return null
        }
        return { conditionId: box.conditionId, branchId: box.branchId }
    })

    /** A press at `pagePoint`, on the box `boxId` or on the map's ground. */
    function pressAt(pagePoint: ViewportPoint, boxId: string | null) {
        mapViewport.pressAt(pagePoint, boxId)
    }

    /** The press ends: a click without moving selects what it clicked, a box or nothing. */
    function release() {
        const clicked = mapViewport.release()

        if (clicked !== undefined) {
            selectedId.value = clicked
        }
    }

    /** One turn of the wheel at `pagePoint`, zooming around it. */
    function wheelAt(pagePoint: ViewportPoint, deltaY: number) {
        const point = screen.viewportPoint(pagePoint)

        if (point !== null) {
            mapViewport.wheelAt(point, deltaY)
        }
    }

    /** Enter or Space on a box selects it and moves to its panel, whose buttons are then a Tab away. */
    function selectFromKeyboard(box: GraphBox) {
        selectedId.value = box.id
        keyboardBoxId = box.id
        void nextTick(screen.focusPanel)
    }

    function backToBox() {
        if (keyboardBoxId !== null) {
            screen.focusBox(keyboardBoxId)
        }
    }

    return {
        graph,
        drawnBoxes,
        edgePaths,
        zoom: mapViewport.zoom,
        pan: mapViewport.pan,
        selectedId: readonly(selectedId),
        selected,
        movableBranch,
        pressAt,
        dragTo: mapViewport.dragTo,
        release,
        wheelAt,
        pressKey: mapViewport.pressKey,
        bringIntoView: mapViewport.bringIntoView,
        selectFromKeyboard,
        backToBox,
    }
}
