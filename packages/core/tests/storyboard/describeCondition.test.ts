import { describe, expect, it } from 'vitest'
import type { StoredCondition } from '../../src/format/storyFormat'
import { describeCondition } from '../../src/storyboard/describeCondition'
import { namedProject } from '../namedProject'

const IS_CALM: StoredCondition = { type: 'is', decisionId: 'mood', valueId: 'calm', negated: false }
const KEPT: StoredCondition = { type: 'remembered', memoryId: 'kept', negated: false }
const SEEN: StoredCondition = { type: 'endingSeen', endingId: 'empty', negated: false }

const CASES: readonly [StoredCondition, string][] = [
    [{ type: 'listItem', listId: 'board', place: { type: 'number', number: 3 }, value: { type: 'text', text: 'cat' }, negated: false }, 'Board 3 is cat'],
    [
        { type: 'listItem', listId: 'board', place: { type: 'counter', counterId: 'cell' }, value: { type: 'decision', decisionId: 'mood' }, negated: true },
        'Board Cell is not {Mood}',
    ],
    [{ type: 'listSize', listId: 'board', operator: '>', amount: 0 }, 'Board size > 0'],
    [{ type: 'listSize', listId: 'board', operator: '<', amount: 0, otherCounterId: 'cell' }, 'Board size < {Cell}'],
    [{ type: 'counter', counterId: 'trust', operator: '=', amount: 3 }, 'Trust is 3'],
    [{ type: 'counter', counterId: 'money', operator: '>=', amount: 150 }, 'Money >= 1.50'],
    [{ type: 'counter', counterId: 'trust', operator: '!=', amount: 0, otherCounterId: 'money' }, 'Trust is not {Money}'],
    [{ type: 'counter', counterId: 'trust', operator: '<', amount: 0, otherCounterId: 'gone' }, 'Trust < {?}'],
    [IS_CALM, 'Mood is calm'],
    [{ ...IS_CALM, negated: true }, 'Mood is not calm'],
    [{ type: 'is', decisionId: 'gone', valueId: 'calm', negated: false }, '? is ?'],
    [KEPT, 'remembered Kept'],
    [{ ...KEPT, negated: true }, 'not remembered Kept'],
    [SEEN, 'seen ending The Empty Room'],
    [{ ...SEEN, negated: true }, 'not seen ending The Empty Room'],
    [{ type: 'and', conditions: [IS_CALM, { type: 'or', conditions: [KEPT, SEEN] }] }, 'Mood is calm and (remembered Kept or seen ending The Empty Room)'],
    [{ type: 'or', conditions: [IS_CALM, { type: 'or', conditions: [KEPT, SEEN] }] }, 'Mood is calm or remembered Kept or seen ending The Empty Room'],
]

describe('describeCondition', () => {
    it.each(CASES)('describes %j as its tag reads', (condition, expected) => {
        expect(describeCondition(condition, namedProject())).toBe(expected)
    })

    it('describes every type of condition', () => {
        expect(new Set(CASES.map(([condition]) => condition.type)).size).toBe(8)
    })
})
