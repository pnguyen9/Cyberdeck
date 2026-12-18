import { describe, expect, it } from 'vitest'
import { required } from '../../src/shared/required'
import { storeCondition } from '../../src/storing/storeCondition'
import { firstOfType, storingOf } from './storingFixture'

const DECLARATIONS = [
    '[decision: Mood = calm | angry]',
    '[counter: Money = 1.50]',
    '[counter: Bet = 1]',
    '[list: Board = 2 × none]',
]

/** The condition of a lone `[if]`, stored. */
function storedIf(condition: string) {
    const storing = storingOf([...DECLARATIONS, `[if: ${condition}]`, 'Yes.', '[end]'])
    const written = required(firstOfType(storing.nodes, 'condition').branches[0]?.condition)

    return { stored: storeCondition(written, storing), storing }
}

describe('storeCondition', () => {
    it('stores a decision’s value by identifier', () => {
        const { stored, storing } = storedIf('Mood is not angry')
        const mood = storing.decisions.find('Mood')

        expect(stored).toEqual({ type: 'is', decisionId: mood.id, valueId: mood.values[1]?.id, negated: true })
    })

    it('stores a counter’s value in its units, or another counter it equals', () => {
        const byAmount = storedIf('Money is 2')

        expect(byAmount.stored).toEqual({ type: 'counter', counterId: byAmount.storing.counters.find('Money').id, operator: '=', amount: 200 })

        const { stored, storing } = storedIf('Money is not {Bet}')

        expect(stored).toEqual({
            type: 'counter',
            counterId: storing.counters.find('Money').id,
            operator: '!=',
            amount: 0,
            otherCounterId: storing.counters.find('Bet').id,
        })
    })

    it('compares a counter with a number in its units, or with another counter', () => {
        const { stored, storing } = storedIf('Money >= 1.25')

        expect(stored).toEqual({ type: 'counter', counterId: storing.counters.find('Money').id, operator: '>=', amount: 125 })

        const other = storedIf('Money < {Bet}')

        expect(other.stored).toMatchObject({ operator: '<', amount: 0, otherCounterId: other.storing.counters.find('Bet').id })
    })

    it('stores a list’s size and a place of a list', () => {
        const size = storedIf('Board size is 2')
        const boardId = size.storing.reading.lists.find('Board').id

        expect(size.stored).toEqual({ type: 'listSize', listId: boardId, operator: '=', amount: 2 })
        expect(storedIf('Board size > {Bet}').stored).toMatchObject({ type: 'listSize', operator: '>', amount: 0 })

        const place = storedIf('Board 1 is not cat')

        expect(place.stored).toEqual({
            type: 'listItem',
            listId: place.storing.reading.lists.find('Board').id,
            place: { type: 'number', number: 1 },
            value: { type: 'text', text: 'cat' },
            negated: true,
        })
    })

    it('stores memories and endings by identifier, making them when first named', () => {
        const { stored, storing } = storedIf('remembered The letter and not seen ending Alone')

        expect(stored).toEqual({
            type: 'and',
            conditions: [
                { type: 'remembered', memoryId: storing.memories.idOf('The letter'), negated: false },
                { type: 'endingSeen', endingId: storing.endings.idOf('Alone'), negated: true },
            ],
        })
    })

    it('throws on a condition the import reported', () => {
        const storing = storingOf(DECLARATIONS)

        expect(() => storeCondition({ type: 'invalid', text: 'Mood maybe' }, storing)).toThrow('Mood maybe')
    })
})
