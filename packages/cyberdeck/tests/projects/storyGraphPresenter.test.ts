import { applyImport, countingEnvironment, createProject, previewImport, required } from '@cyberdeck/core'
import type { ElementSize } from '@cyberdeck/stage'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { storyWords } from '../../src/i18n/storyWords'
import type { ViewportPoint } from '../../src/projects/useMapViewport'
import { pathThrough, useStoryGraph } from '../../src/projects/useStoryGraph'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }
const BLOCK = '# One\nA.\n[choice: Door]\n> Open\n> Leave\n[if: Door is A]\nInside.\n[ending: In]\n[else if: Door is B]\nOutside.\n[else]\nAway.\n[end]'

/**
 * The story's map over the text given, in `language`, its viewport measured at 800 by 600 and found
 * at `viewportCorner` on the page (null: not drawn). What it asked of the screen is noted in `asked`.
 */
async function storyGraphOver(text: string, language: 'en' | 'fr' = 'en', viewportCorner: ViewportPoint | null = { x: 100, y: 50 }) {
    const environment = countingEnvironment()
    const created = createProject({ name: 'Graph', locale: 'en' }, environment)
    const preview = previewImport(text, created, layout)
    const applied = applyImport(preview, created, [], { type: 'newChapters' }, { fileName: null }, environment)
    const size = shallowRef<ElementSize | null>(null)
    const asked: string[] = []
    const storyGraph = inScope(() => useStoryGraph({
        project: shallowRef(applied.project),
        chapters: shallowRef(applied.chapters),
        scenes: shallowRef([]),
        words: () => storyWords[language],
        messages: () => messagesIn(language).storyboard,
        common: () => messagesIn(language).common,
        size,
        screen: {
            viewportPoint: point => viewportCorner === null ? null : { x: point.x - viewportCorner.x, y: point.y - viewportCorner.y },
            focusPanel: () => asked.push('panel'),
            focusBox: boxId => asked.push(`box:${boxId}`),
        },
    }))

    size.value = { width: 800, height: 600, contentWidth: 800, contentHeight: 600 }
    await nextTick()
    const boxOf = (kind: string) => required(storyGraph.graph.value.boxes.find(box => box.kind === kind))

    return { storyGraph, asked, boxOf }
}

describe('useStoryGraph', () => {
    it('words its boxes in the story\'s language, the script\'s own if, else if and else in every language', async () => {
        const { storyGraph } = await storyGraphOver(`${BLOCK}\n# Two\n[only if: Door is A]\nB.`, 'fr')
        const labels = storyGraph.graph.value.boxes.map(box => box.label)

        expect(labels).toEqual(expect.arrayContaining(['Choix : Door', 'if Door is A', 'else if Door is B', 'else', '1 page']))
        const two = required(storyGraph.graph.value.boxes.find(box => box.label === 'Two'))

        expect(two.lines).toEqual(['seulement si Door is A'])
    })

    it('names each box drawn for screen readers: its label, then each of its lines', async () => {
        const { storyGraph } = await storyGraphOver(`${BLOCK}\n# Two\n[only if: Door is A]\nB.`)
        const two = required(storyGraph.drawnBoxes.value.find(box => box.label === 'Two'))

        expect(two.name).toBe('Two, only if Door is A')
    })

    it('draws each line through its points', async () => {
        const { storyGraph } = await storyGraphOver(BLOCK)

        expect(pathThrough([{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }])).toBe('M1,2 L3,4 L5,6')
        expect(storyGraph.edgePaths.value.map(edge => edge.kind)).toEqual(storyGraph.graph.value.edges.map(edge => edge.kind))
        expect(storyGraph.edgePaths.value[0]?.path).toBe(pathThrough(required(storyGraph.graph.value.edges[0]).points))
    })

    it('selects a box clicked without moving, nothing on the ground, and keeps the selection when the map is dragged', async () => {
        const { storyGraph, boxOf } = await storyGraphOver(BLOCK)
        const choice = boxOf('choice')

        storyGraph.pressAt({ x: 10, y: 10 }, choice.id)
        storyGraph.release()
        expect(storyGraph.selected.value?.id).toBe(choice.id)
        storyGraph.pressAt({ x: 10, y: 10 }, null)
        storyGraph.dragTo({ x: 60, y: 10 })
        storyGraph.release()
        expect(storyGraph.selectedId.value).toBe(choice.id)
        storyGraph.pressAt({ x: 10, y: 10 }, null)
        storyGraph.release()
        expect(storyGraph.selected.value).toBeNull()
    })

    it('moves the focus to the panel of a box selected from the keyboard, and Esc back to that box', async () => {
        const { storyGraph, asked, boxOf } = await storyGraphOver(BLOCK)
        const fork = boxOf('fork')

        storyGraph.backToBox()
        expect(asked).toEqual([])
        storyGraph.selectFromKeyboard(fork)
        expect(storyGraph.selectedId.value).toBe(fork.id)
        expect(asked).toEqual([])
        await nextTick()
        expect(asked).toEqual(['panel'])
        storyGraph.backToBox()
        expect(asked).toEqual(['panel', `box:${fork.id}`])
    })

    it('offers to move a branch, never the [else], which stays last', async () => {
        const { storyGraph } = await storyGraphOver(BLOCK)
        const select = (label: string) => {
            storyGraph.pressAt({ x: 0, y: 0 }, required(storyGraph.graph.value.boxes.find(box => box.kind === 'branch' && box.label === label)).id)
            storyGraph.release()
        }

        select('if Door is A')
        const first = required(storyGraph.selected.value)

        expect(storyGraph.movableBranch.value).toEqual({ conditionId: first.conditionId, branchId: first.branchId })
        select('else')
        expect(storyGraph.movableBranch.value).toBeNull()
        storyGraph.pressAt({ x: 0, y: 0 }, required(storyGraph.graph.value.boxes.find(box => box.kind === 'fork')).id)
        storyGraph.release()
        expect(storyGraph.movableBranch.value).toBeNull()
    })

    it('zooms around the point of the viewport under the wheel, and not before the viewport is drawn', async () => {
        const { storyGraph } = await storyGraphOver(BLOCK)
        const zoomBefore = storyGraph.zoom.value
        const panBefore = storyGraph.pan.value

        storyGraph.wheelAt({ x: 100 + panBefore.x, y: 50 + panBefore.y }, -1)
        expect(storyGraph.zoom.value).toBeGreaterThan(zoomBefore)
        // The map's corner was under the pointer, and stays there.
        expect(storyGraph.pan.value).toEqual(panBefore)

        const undrawn = (await storyGraphOver(BLOCK, 'en', null)).storyGraph
        const undrawnZoom = undrawn.zoom.value

        undrawn.wheelAt({ x: 10, y: 10 }, -1)
        expect(undrawn.zoom.value).toBe(undrawnZoom)
    })

    it('moves the map with the arrows, saying which keys were its own', async () => {
        const { storyGraph } = await storyGraphOver(BLOCK)
        const panBefore = storyGraph.pan.value

        expect(storyGraph.pressKey('ArrowLeft')).toBe(true)
        expect(storyGraph.pan.value.x).toBeGreaterThan(panBefore.x)
        expect(storyGraph.pressKey('Tab')).toBe(false)
    })
})
