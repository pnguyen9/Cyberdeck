import { describe, expect, it } from 'vitest'
import { markerText, type MarkerNode } from '../../src/storyboard/markerText'
import { englishStoryWords } from '../englishStoryWords'
import { namedProject } from '../namedProject'

const CASES: readonly [MarkerNode, string][] = [
    [{ type: 'stage', id: 'node', commands: [{ type: 'background', backgroundId: 'roof' }, { type: 'music', musicId: null }] }, 'bg: Rooftop, music: stop'],
    [{ type: 'set', id: 'node', decisionId: 'mood', valueId: 'calm' }, 'Mood = calm'],
    [{ type: 'ask', id: 'node', askedNameId: 'hero' }, 'Hero, Alex by default'],
    [{ type: 'ask', id: 'node', askedNameId: 'gone' }, '?'],
    [{ type: 'count', id: 'node', counterId: 'trust', operation: 'add', amount: 2 }, 'Trust + 2'],
    [
        {
            type: 'askNumber',
            id: 'node',
            counterId: 'trust',
            defaultAmount: 1,
            minimum: { type: 'amount', amount: 0 },
            maximum: { type: 'counter', counterId: 'money' },
        },
        'ask number: Trust = 1, from 0 to {Money}',
    ],
    [{ type: 'gauge', id: 'node', counterId: null, shown: null }, 'gauge: none'],
    [{ type: 'draw', id: 'node', decisionId: 'mood', notInDecisionId: null }, 'Mood = random'],
    [{ type: 'copy', id: 'node', decisionId: 'mood', fromDecisionId: 'clues' }, 'Mood = {Clues}'],
    [{ type: 'list', id: 'node', listId: 'board', change: { type: 'shuffle' } }, 'shuffle: Board'],
    [{ type: 'take', id: 'node', listId: 'board', end: 'first', into: { type: 'counter', counterId: 'cell' } }, 'take: Cell = first of Board'],
    [{ type: 'grid', id: 'node', counterId: 'cell', columns: 4, rows: 4, listId: 'board', characterId: null }, 'choice: Cell grid 4 × 4 from Board'],
    [{ type: 'unset', id: 'node', decisionId: 'clues', valueId: 'key' }, 'Clues: no more Key'],
    [{ type: 'definition', id: 'node', kind: 'counter', definedId: 'trust' }, 'Trust: starts at 2'],
    [{ type: 'ending', id: 'node', endingId: 'empty' }, 'The Empty Room'],
    [{ type: 'remember', id: 'node', memoryId: 'kept' }, 'Kept'],
    [{ type: 'remember', id: 'node', memoryId: 'gone' }, '?'],
    [{ type: 'break', id: 'node' }, 'out of the loop'],
    [{ type: 'play', id: 'node', sceneId: 'caught' }, 'Caught'],
    [{ type: 'play', id: 'node', sceneId: 'gone' }, '?'],
]

describe('markerText', () => {
    it.each(CASES)('reads %j as the storyboard shows it', (node, expected) => {
        const context = { project: namedProject(), words: englishStoryWords, sceneNames: new Map([['caught', 'Caught']]) }

        expect(markerText(node, context)).toBe(expected)
    })

    it('reads a play as unknown without the names of the scenes', () => {
        expect(markerText({ type: 'play', id: 'node', sceneId: 'caught' }, { project: namedProject(), words: englishStoryWords })).toBe('?')
    })

    it('reads every type of marker', () => {
        expect(new Set(CASES.map(([node]) => node.type)).size).toBe(17)
    })
})
