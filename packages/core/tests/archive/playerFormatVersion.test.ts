import { describe, expect, it } from 'vitest'
import { playerFormatVersion } from '../../src/index'
import { storyFromText } from '../runtime/storyFromText'

const formatOf = (lines: string[]) => {
    const story = storyFromText(lines)

    return playerFormatVersion(story.project, story.chapters)
}

const SHOE = ['[counter: Cut = 2]', '[list: Shoe = a | b | c]']

describe('the format a list size compared with a counter needs', () => {
    it('is 3.3, which Datajack 3.2.0 does not read as 0', () => {
        expect(formatOf([...SHOE, '[if: Shoe size < {Cut}]', 'Refill.', '[end]'])).toBe('3.3')
    })

    it('is 3.3 inside an and, an or, an option or a chapter condition', () => {
        expect(formatOf([...SHOE, '[if: Cut > 0 and Shoe size < {Cut}]', 'Refill.', '[end]'])).toBe('3.3')
        expect(formatOf([...SHOE, '[if: Cut > 5 or Shoe size < {Cut}]', 'Refill.', '[end]'])).toBe('3.3')
        expect(formatOf([...SHOE, '[choice: Next]', '> Refill [if: Shoe size < {Cut}]', '> Deal'])).toBe('3.3')
        expect(formatOf([...SHOE, 'Deal.', '# Refill', '[only if: Shoe size < {Cut}]', 'Refill.'])).toBe('3.3')
    })

    it('stays 3.0 for a size compared with a number', () => {
        expect(formatOf([...SHOE, '[if: Shoe size < 1]', 'Refill.', '[end]'])).toBe('3.0')
    })

    it('gives way to a newer format the game also needs', () => {
        expect(formatOf([...SHOE, '[ask code: Door = 1234]', '[if: Shoe size < {Cut}]', 'Refill.', '[end]'])).toBe('3.13')
    })
})

describe('the format two counters compared need', () => {
    it('is 2.1, in a chapter condition too', () => {
        expect(formatOf(['[counter: Money = 3]', '[counter: Bet = 1]', 'Deal.', '# Win', '[only if: Money >= {Bet}]', 'Won.'])).toBe('2.1')
    })
})
