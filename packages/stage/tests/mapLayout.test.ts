import { describe, expect, it } from 'vitest'
import type { MapEdge, MapNode, ProgressMap, ProgressPoint, SaveData } from '@cyberdeck/core'
import {
    cardTowards,
    firstCard,
    firstWholeCard,
    lastColumnCard,
    layOutMap,
    pageTurned,
    tabStopCard,
    turnedPage,
} from '../src/map/mapLayout'

/** A point with one option per id, reached at a given time; its save is never read by the layout. */
function point(key: string, column: number, row: number, optionIds: string[], reachedAt = '2026-12-10T10:00:00.000Z'): MapNode {
    const progressPoint: ProgressPoint = { key, chapterId: 'chapter', choiceId: 'choice', reachedAt, save: {} as SaveData, taken: [] }

    return {
        type: 'point',
        key,
        column,
        row,
        point: progressPoint,
        chapterTitle: null,
        decisionName: key,
        options: optionIds.map(optionId => ({ optionId, text: optionId, next: null, isTaken: true, offeredIn: null })),
    }
}

function end(key: string, column: number, row: number): MapNode {
    return { type: 'end', key, column, row, endingName: null }
}

function mapOf(nodes: MapNode[], edges: MapEdge[] = []): ProgressMap {
    return {
        nodes,
        edges,
        columnCount: Math.max(...nodes.map(node => node.column)) + 1,
        rowCount: Math.max(...nodes.map(node => node.row)) + 1,
        endingsReached: 0,
        endingsTotal: 0,
    }
}

const edge = (from: string, optionId: string, to: string, label: string | null = null, under: number | null = null): MapEdge =>
    ({ from, optionId, to, label, under })

/** Three columns: two cards in the first, one in the second's top row, three in the last. */
const GRID = mapOf([
    end('a0', 0, 0), end('a1', 0, 1),
    end('b0', 1, 0),
    end('c0', 2, 0), end('c1', 2, 1), end('c2', 2, 2),
])
const nodeOf = (map: ProgressMap, key: string) => map.nodes.find(node => node.key === key) as MapNode

describe('the map\'s layout', () => {
    it('stands cards in columns and rows, and draws a curve from an option to where it led', () => {
        const map = mapOf([point('start', 0, 0, ['go']), end('end', 1, 0)], [edge('start', 'go', 'end')])
        const layout = layOutMap(map)

        expect(Object.fromEntries(layout.positions)).toEqual({ start: { x: 24, y: 24 }, end: { x: 444, y: 24 } })
        expect([layout.width, layout.height, layout.rowHeight, layout.cardsHeight]).toEqual([728, 226, 178, 138])
        expect(layout.curves).toEqual([{
            key: 'start/go/end',
            from: 'start',
            option: 'start/go',
            path: 'M 284 101 H 284 C 364 101, 364 52, 444 52',
            isUnder: false,
            label: null,
        }])
        expect(layout.lastColumnScrollTop).toBe(0)
    })

    it('writes the option over a line where its point branches, and runs lines in their own lanes under a point in their way', () => {
        const nodes = [point('start', 0, 0, ['one', 'two', 'three']), point('middle', 1, 0, []), end('end', 2, 0)]
        const lines = ['one', 'two', 'three'].map(optionId => edge('start', optionId, 'end', optionId, 0))
        const layout = layOutMap(mapOf(nodes, lines))

        expect(layout.curves.every(curve => curve.isUnder)).toBe(true)
        expect(layout.curves[0]?.label).toEqual({ text: 'one', x: 290, y: 96 })
        // Three lanes need more than the least gap between rows.
        expect(layout.rowHeight - layout.cardsHeight).toBe(48)
        expect(new Set(layout.curves.map(curve => curve.path)).size).toBe(3)
    })
})

describe('page turns', () => {
    it('make the last column wholly in view the first, and back', () => {
        expect(pageTurned(0, 1000, 420, 260, 1)).toBe(420)
        expect(pageTurned(420, 1000, 420, 260, -1)).toBe(0)
    })

    it('never move on by more than the view less a strip of what it showed', () => {
        expect(pageTurned(0, 300, 420, 260, 1)).toBe(236)
    })

    it('turn across the columns, or down the rows of the layout', () => {
        const layout = layOutMap(GRID)

        expect(turnedPage(layout, { left: 0, top: 10, width: 1000, height: 300 }, 'across', 1)).toEqual({ left: 420, top: 10 })
        expect(turnedPage(layout, { left: 10, top: 0, width: 1000, height: 300 }, 'down', 1)).toEqual({ left: 10, top: 192 })
    })
})

describe('moving between cards', () => {
    it('goes up and down a column, and stops at its ends', () => {
        expect(cardTowards(GRID, nodeOf(GRID, 'c1'), 'down')?.key).toBe('c2')
        expect(cardTowards(GRID, nodeOf(GRID, 'c1'), 'up')?.key).toBe('c0')
        expect(cardTowards(GRID, nodeOf(GRID, 'c2'), 'down')).toBeUndefined()
    })

    it('goes left and right to the card closest in height, the higher of two as close', () => {
        expect(cardTowards(GRID, nodeOf(GRID, 'a1'), 'right')?.key).toBe('b0')
        expect(cardTowards(GRID, nodeOf(GRID, 'c1'), 'left')?.key).toBe('b0')
        expect(cardTowards(GRID, nodeOf(GRID, 'b0'), 'right')?.key).toBe('c0')
        expect(cardTowards(GRID, nodeOf(GRID, 'a0'), 'left')).toBeUndefined()
    })

    it('goes Home to the first card, and End to the first card of the last column', () => {
        expect(firstCard(GRID)?.key).toBe('a0')
        expect(lastColumnCard(GRID)?.key).toBe('c0')
    })

    it('follows a page turn to the first card wholly in view, in the column or row it starts with', () => {
        const layout = layOutMap(GRID)
        const view = { left: 400, top: 0, width: 900, height: 2000 }

        expect(firstWholeCard(GRID, layout, view, 'across')?.key).toBe('b0')
        expect(firstWholeCard(GRID, layout, { ...view, top: 100 }, 'down')?.key).toBe('c1')
        expect(firstWholeCard(GRID, layout, { ...view, width: 100 }, 'across')).toBeUndefined()
    })
})

describe('the map\'s Tab stop', () => {
    it('is on the card last focused, else the point reached last, else the first card', () => {
        const map = mapOf([
            point('first', 0, 0, [], '2026-12-10T10:00:00.000Z'),
            point('later', 1, 0, [], '2026-12-10T11:00:00.000Z'),
            end('end', 2, 0),
        ])

        expect(tabStopCard(map, null)).toBe('later')
        expect(tabStopCard(map, 'end')).toBe('end')
        expect(tabStopCard(map, 'gone')).toBe('later')
        expect(tabStopCard(GRID, null)).toBe('a0')
        expect(tabStopCard(mapOf([]), null)).toBeNull()
    })
})
