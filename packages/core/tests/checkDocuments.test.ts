import { describe, expect, it } from 'vitest'
import { checkChapterDocument } from '../src/index'

const chapterOf = (node: object) => ({ formatVersion: '3.7', id: 'chapter', title: null, nodes: [node], createdAt: '', updatedAt: '' })
const nodeRead = (node: object) => checkChapterDocument(chapterOf(node), 'chapter').nodes[0]
const counterIs = { type: 'counter', counterId: 'trust', operator: '>', amount: 2 }
const itemInDeck = { type: 'item', listId: 'deck', place: { type: 'counter', counterId: 'cell' } }
const ifBranch = { id: 'if', condition: { type: 'and', conditions: [counterIs] }, nodes: [{ type: 'break', id: 'break' }] }
const page = { type: 'page', id: 'page', kind: 'narration', speakerId: null, text: 'Hello.', commandsBefore: [], inlineCommands: [] }

describe('checkChapterDocument reads every kind of node', () => {
    it.each<[string, object, object]>([
        ['a page, inline commands in the order of the text, styles kept', {
            ...page,
            inlineCommands: [{ type: 'clear', offset: 4 }, { type: 'clear', offset: 1 }],
            styles: [{ start: 0, end: 5, styleId: 'loud' }],
            extra: true,
        }, {
            ...page,
            inlineCommands: [{ type: 'clear', offset: 1 }, { type: 'clear', offset: 4 }],
            styles: [{ start: 0, end: 5, styleId: 'loud' }],
        }],
        ['a stage', { type: 'stage', id: 'stage', commands: [{ type: 'music', musicId: null }] }, {
            type: 'stage', id: 'stage', commands: [{ type: 'music', musicId: null }],
        }],
        ['a choice, timed, below, an option timing out with a condition', {
            type: 'choice', id: 'choice', decisionId: 'mood', timeLimitMs: 5000, below: true,
            options: [{ id: 'option', text: 'Yes', valueId: 'yes', condition: counterIs, timeout: true }],
        }, {
            type: 'choice', id: 'choice', decisionId: 'mood', timeLimitMs: 5000, below: true,
            options: [{ id: 'option', text: 'Yes', valueId: 'yes', condition: counterIs, timeout: true }],
        }],
        ['an ask', { type: 'ask', id: 'ask', askedNameId: 'hero' }, { type: 'ask', id: 'ask', askedNameId: 'hero' }],
        ['a list place set', {
            type: 'list', id: 'list', listId: 'board',
            change: { type: 'set', place: { type: 'number', number: 1 }, value: itemInDeck },
        }, {
            type: 'list', id: 'list', listId: 'board',
            change: { type: 'set', place: { type: 'number', number: 1 }, value: itemInDeck },
        }],
        ['a list added to', { type: 'list', id: 'list', listId: 'board', change: { type: 'add', value: { type: 'text', text: 'x' } } }, {
            type: 'list', id: 'list', listId: 'board', change: { type: 'add', value: { type: 'text', text: 'x' } },
        }],
        ['a list shuffled', { type: 'list', id: 'list', listId: 'board', change: { type: 'shuffle', extra: 1 } }, {
            type: 'list', id: 'list', listId: 'board', change: { type: 'shuffle' },
        }],
        ['a grid with every optional field', {
            type: 'grid', id: 'grid', counterId: 'cell', columns: 3, rows: 2, listId: 'tiles', characterId: null,
            columnsFrom: 'wide', rowsFrom: 'high', caption: 'Pick', markCounterId: 'flag', edgeToEdge: true,
        }, {
            type: 'grid', id: 'grid', counterId: 'cell', columns: 3, rows: 2, listId: 'tiles', characterId: null,
            columnsFrom: 'wide', rowsFrom: 'high', caption: 'Pick', markCounterId: 'flag', edgeToEdge: true,
        }],
        ['a take into a decision', { type: 'take', id: 'take', listId: 'deck', end: 'first', into: { type: 'decision', decisionId: 'card' } }, {
            type: 'take', id: 'take', listId: 'deck', end: 'first', into: { type: 'decision', decisionId: 'card' },
        }],
        ['a take into a counter', { type: 'take', id: 'take', listId: 'deck', end: 'last', into: { type: 'other', counterId: 'cut' } }, {
            type: 'take', id: 'take', listId: 'deck', end: 'last', into: { type: 'counter', counterId: 'cut' },
        }],
        ['a copy', { type: 'copy', id: 'copy', decisionId: 'mood', fromDecisionId: 'weather' }, {
            type: 'copy', id: 'copy', decisionId: 'mood', fromDecisionId: 'weather',
        }],
        ['a draw', { type: 'draw', id: 'draw', decisionId: 'card', notInDecisionId: null }, {
            type: 'draw', id: 'draw', decisionId: 'card', notInDecisionId: null,
        }],
        ['a gauge', {
            type: 'gauge', id: 'gauge', counterId: 'hp',
            shown: { maximum: { type: 'counter', counterId: 'most' }, place: 'top left', color: null, numbers: true, label: null },
        }, {
            type: 'gauge', id: 'gauge', counterId: 'hp',
            shown: { maximum: { type: 'counter', counterId: 'most' }, place: 'top left', color: null, numbers: true, label: null },
        }],
        ['a number asked for', { type: 'askNumber', id: 'ask', counterId: 'bet', defaultAmount: 1, minimum: { type: 'amount', amount: 1 }, maximum: null }, {
            type: 'askNumber', id: 'ask', counterId: 'bet', defaultAmount: 1, minimum: { type: 'amount', amount: 1 }, maximum: null,
        }],
        ['a code asked for under the name its field shows', {
            type: 'askCode', id: 'ask', decisionId: 'riddle', rightValueId: 'right', wrongValueId: 'wrong', answers: ['bougie'], shownAs: 'Énigme',
        }, {
            type: 'askCode', id: 'ask', decisionId: 'riddle', rightValueId: 'right', wrongValueId: 'wrong', answers: ['bougie'], shownAs: 'Énigme',
        }],
        ['a number asked for under the name its field shows', {
            type: 'askNumber', id: 'ask', counterId: 'bet', defaultAmount: 1, minimum: null, maximum: null, shownAs: 'Mise',
        }, {
            type: 'askNumber', id: 'ask', counterId: 'bet', defaultAmount: 1, minimum: null, maximum: null, shownAs: 'Mise',
        }],
        ['a set', { type: 'set', id: 'set', decisionId: 'mood', valueId: 'calm' }, { type: 'set', id: 'set', decisionId: 'mood', valueId: 'calm' }],
        ['an unset', { type: 'unset', id: 'unset', decisionId: 'mood', valueId: null }, { type: 'unset', id: 'unset', decisionId: 'mood', valueId: null }],
        ['a count from another counter and a list item, at random', {
            type: 'count', id: 'count', counterId: 'roll', operation: 'random', amount: 1, maximum: 6,
            from: { counterId: 'bet', factor: -1 }, fromItem: { listId: 'deck', place: { type: 'number', number: 2 } },
        }, {
            type: 'count', id: 'count', counterId: 'roll', operation: 'random', amount: 1, maximum: 6,
            from: { counterId: 'bet', factor: -1 }, fromItem: { listId: 'deck', place: { type: 'number', number: 2 } },
        }],
        ['an ending', { type: 'ending', id: 'ending', endingId: 'good' }, { type: 'ending', id: 'ending', endingId: 'good' }],
        ['a memory forgotten', { type: 'remember', id: 'remember', memoryId: 'rain', forget: true }, {
            type: 'remember', id: 'remember', memoryId: 'rain', forget: true,
        }],
        ['a definition', { type: 'definition', id: 'definition', kind: 'style', definedId: 'loud' }, {
            type: 'definition', id: 'definition', kind: 'style', definedId: 'loud',
        }],
        ['a play', { type: 'play', id: 'play', sceneId: 'talk' }, { type: 'play', id: 'play', sceneId: 'talk' }],
        ['a condition with its branches', {
            type: 'condition', id: 'condition',
            branches: [ifBranch, { id: 'else', condition: null, nodes: [] }],
        }, {
            type: 'condition', id: 'condition',
            branches: [ifBranch, { id: 'else', condition: null, nodes: [] }],
        }],
        ['a condition on the foes left', {
            type: 'condition', id: 'condition',
            branches: [{ id: 'if', condition: { type: 'noFoes', negated: false }, nodes: [] }],
        }, {
            type: 'condition', id: 'condition',
            branches: [{ id: 'if', condition: { type: 'noFoes', negated: false }, nodes: [] }],
        }],
    ])('%s', (_title, node, expected) => {
        expect(nodeRead(node)).toEqual(expected)
    })
})

describe('checkChapterDocument refuses a faulty node', () => {
    it.each<[string, object, string]>([
        ['a node of no known type', { type: 'dance', id: 'dance' }, 'chapter.nodes[0].type: expected a story node'],
        [
            'a page style outside its text',
            { ...page, styles: [{ start: 2, end: 9, styleId: 'loud' }] },
            'chapter.nodes[0].styles[0]: expected a part of the page text',
        ],
        [
            'a page style ending before it starts',
            { ...page, styles: [{ start: 3, end: 2, styleId: 'loud' }] },
            'chapter.nodes[0].styles[0]: expected a part of the page text',
        ],
        [
            'a choice time limit too long',
            { type: 'choice', id: 'choice', decisionId: 'mood', options: [], timeLimitMs: 700_000 },
            'chapter.nodes[0].timeLimitMs: expected a duration',
        ],
        [
            'a choice below that is not true',
            { type: 'choice', id: 'choice', decisionId: 'mood', options: [], below: false },
            'chapter.nodes[0].below: expected true',
        ],
        ['an option condition of no known type', {
            type: 'choice', id: 'choice', decisionId: 'mood', options: [{ id: 'option', text: 'Yes', valueId: 'yes', condition: { type: 'maybe' } }],
        }, 'chapter.nodes[0].options[0].condition.type: expected is, counter, remembered, endingSeen, noFoes, and or or'],
        [
            'a list change of no known type',
            { type: 'list', id: 'list', listId: 'board', change: { type: 'sort' } },
            'chapter.nodes[0].change.type: expected set, add, shuffle, clear, places or members',
        ],
        ['a list change that is no object', { type: 'list', id: 'list', listId: 'board', change: 'add' }, 'chapter.nodes[0].change: expected an object'],
        ['a list value of no known type', {
            type: 'list', id: 'list', listId: 'board', change: { type: 'add', value: { type: 'colour' } },
        }, 'chapter.nodes[0].change.value.type: expected text, decision, counter or item'],
        [
            'a take from no known end',
            { type: 'take', id: 'take', listId: 'deck', end: 'middle', into: { type: 'decision', decisionId: 'card' } },
            'chapter.nodes[0].end: expected first or last',
        ],
        ['a count from a counter with no factor', {
            type: 'count', id: 'count', counterId: 'roll', operation: 'add', amount: 1, from: { counterId: 'bet' },
        }, 'chapter.nodes[0].from.factor: expected a number'],
        ['a count from a list item with no place', {
            type: 'count', id: 'count', counterId: 'roll', operation: 'add', amount: 1, fromItem: { listId: 'deck' },
        }, 'chapter.nodes[0].fromItem.place: expected an object'],
        ['a random count whose highest number is below its lowest', {
            type: 'count', id: 'count', counterId: 'roll', operation: 'random', amount: 6, maximum: 1,
        }, 'chapter.nodes[0].maximum: expected a number at least the lowest one'],
        ['a gauge maximum of no known type', {
            type: 'gauge', id: 'gauge', counterId: 'hp', shown: { maximum: { type: 'list' }, place: 'top left', color: null, numbers: true, label: null },
        }, 'chapter.nodes[0].shown.maximum.type: expected amount or counter'],
        ['a condition whose branches are no list', { type: 'condition', id: 'condition', branches: 'none' }, 'chapter.nodes[0].branches: expected a list'],
        ['a branch whose nodes are no list', {
            type: 'condition', id: 'condition', branches: [{ id: 'if', condition: null, nodes: 'none' }],
        }, 'chapter.nodes[0].branches[0].nodes: expected a list'],
        ['a branch node of no known type', {
            type: 'condition', id: 'condition', branches: [{ id: 'if', condition: null, nodes: [{ type: 'dance' }] }],
        }, 'chapter.nodes[0].branches[0].nodes[0].type: expected a story node'],
    ])('%s', (_title, node, message) => {
        expect(() => nodeRead(node)).toThrow(message)
    })
})
