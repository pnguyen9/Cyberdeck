import { describe, expect, it } from 'vitest'
import { boxToward, gridBoxes, type Box, type Direction } from '../src/input/arrowNavigation'

const box = (left: number, top: number, width = 100, height = 40): Box => ({ left, top, width, height })

/** The indexes reached pressing each arrow in turn, from `start`. */
function walk(boxes: readonly (Box | null)[], start: number, directions: readonly Direction[]): number[] {
    const reached: number[] = []

    directions.reduce((index, direction) => {
        const next = boxToward(boxes, index, direction)

        reached.push(next)
        return next
    }, start)
    return reached
}

describe('the arrows over a column of buttons, a small one backing out centred under it', () => {
    const column = [box(0, 0, 400), box(0, 60, 400), box(0, 120, 400), box(150, 180, 100)]

    it('go down to the button backing out and around to the first, up the other way', () => {
        expect(walk(column, 0, ['down', 'down', 'down', 'down'])).toEqual([1, 2, 3, 0])
        expect(walk(column, 0, ['up', 'up'])).toEqual([3, 2])
    })

    it('stay put going left or right, nothing beside, the button backing out a little off centre', () => {
        const offCentre = [...column.slice(0, 3), box(149, 180, 100)]

        expect(walk(offCentre, 1, ['left', 'right'])).toEqual([1, 1])
        expect(walk(offCentre, 3, ['left', 'right'])).toEqual([3, 3])
    })
})

describe('the arrows over a row of buttons, one backing out under it', () => {
    const row = [box(0, 0), box(120, 0), box(240, 0), box(130, 80, 80)]

    it('go left and right along the row, around from either end', () => {
        expect(walk(row, 0, ['right', 'right', 'right'])).toEqual([1, 2, 0])
        expect(walk(row, 0, ['left', 'left'])).toEqual([2, 1])
    })

    it('reach the button backing out going down from any of the row, and come up to the one above it', () => {
        expect([0, 1, 2].map(index => boxToward(row, index, 'down'))).toEqual([3, 3, 3])
        expect(boxToward(row, 3, 'up')).toBe(1)
    })
})

describe('the arrows over rows wrapped, the shorter last one centred', () => {
    // A B C over D E, shifted half a button.
    const rows = [box(0, 0), box(120, 0), box(240, 0), box(60, 60), box(180, 60)]

    it('go down to the nearest below and up to the nearest above, the leftmost of equals', () => {
        expect([0, 1, 2].map(index => boxToward(rows, index, 'down'))).toEqual([3, 3, 4])
        expect([3, 4].map(index => boxToward(rows, index, 'up'))).toEqual([0, 1])
    })

    it('keep to the row going sideways, and to the column going around', () => {
        expect(walk(rows, 3, ['right', 'right'])).toEqual([4, 3])
        expect(boxToward(rows, 4, 'down')).toBe(1)
    })

    it('leave a button alone in its row for the nearest one that way', () => {
        const withBackOut = [...rows, box(130, 120, 80)]

        expect(boxToward(withBackOut, 5, 'right')).toBe(4)
    })
})

describe('the arrows over a grid', () => {
    const tile = (column: number, row: number) => box(column, row, 1, 1)
    // Three columns, the second row one tile short.
    const grid = [tile(0, 0), tile(1, 0), tile(2, 0), tile(0, 1), tile(1, 1)]

    it('move in every direction, around a row or a column at its end', () => {
        expect(walk(grid, 0, ['right', 'down', 'left', 'left', 'up', 'up'])).toEqual([1, 4, 3, 4, 1, 4])
    })

    it('go from a tile alone in its column to the nearest tile that way', () => {
        expect(walk(grid, 2, ['down', 'up'])).toEqual([4, 1])
    })
})

describe('the arrows over boxes not drawn', () => {
    it('never reach them, and stay put from one', () => {
        expect(boxToward([box(0, 0), null, box(240, 0)], 0, 'right')).toBe(2)
        expect(boxToward([null, box(120, 0)], 0, 'right')).toBe(0)
    })
})

describe('the boxes of a grid', () => {
    it('sets each item in its cell, a row after another', () => {
        expect(gridBoxes(5, 2)).toEqual([box(0, 0, 1, 1), box(1, 0, 1, 1), box(0, 1, 1, 1), box(1, 1, 1, 1), box(0, 2, 1, 1)])
    })
})
