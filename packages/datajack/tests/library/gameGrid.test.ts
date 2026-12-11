import { describe, expect, it } from 'vitest'
import { movedCardIndex } from '../../src/library/gameGrid'

// Seven cards in rows of three:
//   0 1 2
//   3 4 5
//   6
describe('moving between the cards of the library', () => {
    it('moves by one card left and right, stopping at either end', () => {
        expect(movedCardIndex('ArrowRight', 2, 7, 3)).toBe(3)
        expect(movedCardIndex('ArrowLeft', 3, 7, 3)).toBe(2)
        expect(movedCardIndex('ArrowLeft', 0, 7, 3)).toBe(0)
        expect(movedCardIndex('ArrowRight', 6, 7, 3)).toBe(6)
    })

    it('moves by a row up and down', () => {
        expect(movedCardIndex('ArrowDown', 1, 7, 3)).toBe(4)
        expect(movedCardIndex('ArrowUp', 4, 7, 3)).toBe(1)
        expect(movedCardIndex('ArrowUp', 1, 7, 3)).toBe(1)
    })

    it('goes down to the last card when the row below is too short to hold one beneath', () => {
        expect(movedCardIndex('ArrowDown', 5, 7, 3)).toBe(6)
        expect(movedCardIndex('ArrowDown', 6, 7, 3)).toBe(6)
    })

    it('stays put going down from the last row', () => {
        expect(movedCardIndex('ArrowDown', 4, 6, 3)).toBe(4)
    })

    it('goes to the first and the last card with Home and End', () => {
        expect(movedCardIndex('Home', 5, 7, 3)).toBe(0)
        expect(movedCardIndex('End', 1, 7, 3)).toBe(6)
    })

    it('moves along a single column', () => {
        expect(movedCardIndex('ArrowDown', 0, 3, 1)).toBe(1)
        expect(movedCardIndex('ArrowRight', 0, 3, 1)).toBe(1)
    })

    it('leaves other keys alone', () => {
        expect(movedCardIndex('Enter', 1, 7, 3)).toBeNull()
        expect(movedCardIndex('PageDown', 1, 7, 3)).toBeNull()
    })
})
