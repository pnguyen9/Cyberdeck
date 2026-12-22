import { describe, expect, it } from 'vitest'
import { movedCardIndex } from '../../src/library/gameGrid'

// Seven cards in rows of three:
//   0 1 2
//   3 4 5
//   6
describe('moving between the cards of the library', () => {
    it('moves by one card left and right, round from either end of the row', () => {
        expect(movedCardIndex('ArrowRight', 1, 7, 3)).toBe(2)
        expect(movedCardIndex('ArrowLeft', 4, 7, 3)).toBe(3)
        expect(movedCardIndex('ArrowRight', 2, 7, 3)).toBe(0)
        expect(movedCardIndex('ArrowLeft', 3, 7, 3)).toBe(5)
    })

    it('moves by a row up and down, round from either end of the column', () => {
        expect(movedCardIndex('ArrowDown', 1, 7, 3)).toBe(4)
        expect(movedCardIndex('ArrowUp', 4, 7, 3)).toBe(1)
        expect(movedCardIndex('ArrowUp', 1, 7, 3)).toBe(4)
        expect(movedCardIndex('ArrowDown', 6, 7, 3)).toBe(0)
        expect(movedCardIndex('ArrowDown', 5, 7, 3)).toBe(2)
    })

    it('goes down to the nearest card below from a card alone in its column', () => {
        // Five cards: 0 1 2 / 3 4
        expect(movedCardIndex('ArrowDown', 2, 5, 3)).toBe(4)
        expect(movedCardIndex('ArrowUp', 2, 5, 3)).toBe(2)
    })

    it('goes from a card alone in its row to the nearest card that way, or stays put with none', () => {
        expect(movedCardIndex('ArrowRight', 6, 7, 3)).toBe(4)
        expect(movedCardIndex('ArrowLeft', 6, 7, 3)).toBe(6)
    })

    it('goes to the first and the last card with Home and End', () => {
        expect(movedCardIndex('Home', 5, 7, 3)).toBe(0)
        expect(movedCardIndex('End', 1, 7, 3)).toBe(6)
    })

    it('moves along a single column, round from its end', () => {
        expect(movedCardIndex('ArrowDown', 0, 3, 1)).toBe(1)
        expect(movedCardIndex('ArrowDown', 2, 3, 1)).toBe(0)
        expect(movedCardIndex('ArrowRight', 0, 3, 1)).toBe(0)
    })

    it('leaves other keys alone', () => {
        expect(movedCardIndex('Enter', 1, 7, 3)).toBeNull()
        expect(movedCardIndex('PageDown', 1, 7, 3)).toBeNull()
    })
})
