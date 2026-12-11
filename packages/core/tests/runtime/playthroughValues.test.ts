import { describe, expect, it } from 'vitest'
import type { Decision, StoredCondition } from '../../src/format/storyFormat'
import { PlaythroughValues, withNameGiven, type PlaythroughHeld } from '../../src/runtime/playthroughValues'

const decision = (id: string, valueNames: readonly string[], multiple = false): Decision => ({
    id,
    name: id,
    multiple,
    values: valueNames.map(name => ({ id: `${id}-${name}`, name })),
})

const valuesOf = (profile = { isRemembered: (memoryId: string) => memoryId === 'met', hasSeenEnding: () => false }) =>
    new PlaythroughValues(
        {
            decisions: [decision('door', ['Red', 'Blue']), decision('bag', ['Key', 'Map'], true)],
            counters: [
                { id: 'gold', name: 'gold', initial: 3 },
                { id: 'cash', name: 'cash', initial: 250, decimals: 2 },
                { id: 'cell', name: 'cell', initial: 2 },
            ],
            lists: [{ id: 'board', name: 'board', initial: ['cat', 'dog', 'owl'] }],
        },
        profile,
    )

const EMPTY: PlaythroughHeld = { decisions: {}, counters: {}, seed: 1 }

describe('PlaythroughValues', () => {
    it('reads a counter never changed as its initial value, and converts between decimals', () => {
        const values = valuesOf()

        expect(values.countOf(EMPTY, 'gold')).toBe(3)
        expect(values.wholeCountOf(EMPTY, 'cash')).toBe(2)
        expect(values.inUnitsOf(3, 'gold', 'cash')).toBe(300)
        expect(values.countOf(values.withCount(EMPTY, 'gold', 7), 'gold')).toBe(7)
    })

    it('rounds a bound read from a counter towards the inside', () => {
        const values = valuesOf()

        expect(values.boundOf(EMPTY, { type: 'counter', counterId: 'cash' }, 'gold', 'up')).toBe(3)
        expect(values.boundOf(EMPTY, { type: 'counter', counterId: 'cash' }, 'gold', 'down')).toBe(2)
        expect(values.boundOf(EMPTY, null, 'gold', 'down')).toBeNull()
    })

    it('reads a list never changed as it starts, and a place from a counter', () => {
        const values = valuesOf()

        expect(values.listOf(EMPTY, 'board')).toEqual(['cat', 'dog', 'owl'])
        expect(values.itemAt(EMPTY, 'board', { type: 'counter', counterId: 'cell' })).toBe('dog')
        expect(values.itemAt(EMPTY, 'board', { type: 'number', number: 9 })).toBe('')
    })

    it('replaces the value of a single decision and adds to one holding several, leaving the given one as it was', () => {
        const values = valuesOf()
        const chosen = values.decide(values.decide(EMPTY, 'door', 'door-Red'), 'door', 'door-Blue')
        const packed = values.decide(values.decide(EMPTY, 'bag', 'bag-Key'), 'bag', 'bag-Map')

        expect(values.heldValues(chosen, 'door')).toEqual(['door-Blue'])
        expect(values.heldValues(packed, 'bag')).toEqual(['bag-Key', 'bag-Map'])
        expect(values.heldValues(values.undecide(packed, 'bag', 'bag-Key'), 'bag')).toEqual(['bag-Map'])
        expect(EMPTY.decisions).toEqual({})
    })

    it('finds a value by name whatever the case, and gives the name of the value held', () => {
        const values = valuesOf()

        expect(values.valueNamed('door', ' blue ')?.id).toBe('door-Blue')
        expect(values.heldValueName(values.decide(EMPTY, 'door', 'door-Red'), 'door')).toBe('Red')
        expect(values.heldValues({ ...EMPTY, decisions: {} }, 'constructor')).toEqual([])
    })

    it('writes a value as text: a decision, a counter with its decimals, another place', () => {
        const values = valuesOf()
        const held = values.decide(EMPTY, 'door', 'door-Red')

        expect(values.textOf(held, { type: 'decision', decisionId: 'door' })).toBe('Red')
        expect(values.textOf(held, { type: 'counter', counterId: 'cash' })).toBe('2.50')
        expect(values.textOf(held, { type: 'item', listId: 'board', place: { type: 'number', number: 3 } })).toBe('owl')
    })

    it('tests conditions on counters, decisions, lists and what the profile knows', () => {
        const values = valuesOf()
        const held = values.decide(EMPTY, 'door', 'door-Red')
        const holds = (condition: StoredCondition) => values.holds(held, condition)

        expect(holds({ type: 'counter', counterId: 'gold', operator: '>', amount: 2 })).toBe(true)
        expect(holds({ type: 'counter', counterId: 'gold', operator: '>', amount: 0, otherCounterId: 'cash' })).toBe(true)
        expect(holds({ type: 'is', decisionId: 'door', valueId: 'door-Red', negated: true })).toBe(false)
        expect(holds({ type: 'listSize', listId: 'board', operator: '=', amount: 3 })).toBe(true)
        expect(holds({
            type: 'listItem',
            listId: 'board',
            place: { type: 'number', number: 1 },
            value: { type: 'text', text: 'CAT' },
            negated: false,
        })).toBe(true)
        expect(holds({ type: 'remembered', memoryId: 'met', negated: false })).toBe(true)
        expect(holds({ type: 'endingSeen', endingId: 'good', negated: true })).toBe(true)
        const remembered: StoredCondition = { type: 'remembered', memoryId: 'met', negated: false }
        const seen: StoredCondition = { type: 'endingSeen', endingId: 'good', negated: false }

        expect(holds({ type: 'and', conditions: [remembered, seen] })).toBe(false)
        expect(holds({ type: 'or', conditions: [remembered, seen] })).toBe(true)
    })

    it('changes a list: a place past the end lengthens it, a shuffle draws from the seed', () => {
        const values = valuesOf()
        const set = values.changeList(EMPTY, {
            type: 'list',
            id: 'set',
            listId: 'board',
            change: { type: 'set', place: { type: 'number', number: 5 }, value: { type: 'text', text: 'bat' } },
        })
        const shuffled = values.changeList(EMPTY, { type: 'list', id: 'shuffle', listId: 'board', change: { type: 'shuffle' } })

        expect(values.listOf(set, 'board')).toEqual(['cat', 'dog', 'owl', '', 'bat'])
        expect([...values.listOf(shuffled, 'board')].sort()).toEqual(['cat', 'dog', 'owl'])
        expect(shuffled.seed).not.toBe(EMPTY.seed)
        expect(values.changeList(EMPTY, { type: 'list', id: 'shuffle', listId: 'board', change: { type: 'shuffle' } })).toEqual(shuffled)
    })

    it('gives a value taken to a counter as a number, or to a decision as the value of that name', () => {
        const values = valuesOf()

        expect(values.countOf(values.giveTaken(EMPTY, { type: 'counter', counterId: 'cash' }, '1.25'), 'cash')).toBe(125)
        expect(values.giveTaken(EMPTY, { type: 'counter', counterId: 'gold' }, 'owl')).toBe(EMPTY)
        expect(values.heldValues(values.giveTaken(EMPTY, { type: 'decision', decisionId: 'door' }, 'blue'), 'door')).toEqual(['door-Blue'])
    })

    it('keeps a name typed, and leaves the default when nothing is typed', () => {
        expect(withNameGiven({}, 'hero', ' Ada ')).toEqual({ hero: 'Ada' })
        expect(withNameGiven({ hero: 'Ada' }, 'hero', '  ')).toEqual({})
    })
})
