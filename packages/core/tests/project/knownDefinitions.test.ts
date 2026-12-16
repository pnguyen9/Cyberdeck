import { describe, expect, it } from 'vitest'
import type { ChapterDocument, ProjectDocument, StoredCondition, StoredNode } from '../../src/format/storyFormat'
import { refersOnlyToKnownDefinitions } from '../../src/project/knownDefinitions'
import { namedProject } from '../namedProject'

const IS_CALM: StoredCondition = { type: 'is', decisionId: 'mood', valueId: 'calm', negated: false }

const withoutCalm = (project: ProjectDocument): ProjectDocument => ({
    ...project,
    decisions: project.decisions.map(decision => ({ ...decision, values: decision.values.filter(value => value.id !== 'calm') })),
})
const withoutDecision = (decisionId: string) => (project: ProjectDocument): ProjectDocument => ({
    ...project,
    decisions: project.decisions.filter(decision => decision.id !== decisionId),
})
const withoutCounter = (counterId: string) => (project: ProjectDocument): ProjectDocument => ({
    ...project,
    counters: project.counters.filter(counter => counter.id !== counterId),
})
const withoutLists = (project: ProjectDocument): ProjectDocument => ({ ...project, lists: [] })
const withoutStyles = (project: ProjectDocument): ProjectDocument => ({ ...project, styles: [] })

function chapterOf(nodes: StoredNode[], condition?: StoredCondition): ChapterDocument {
    return {
        formatVersion: '3.7',
        id: 'chapter',
        title: null,
        nodes,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        ...(condition === undefined ? {} : { condition }),
    }
}

/** A node referring to some definitions, and a project change that removes one of them. */
const NODE_CASES: readonly [StoredNode, (project: ProjectDocument) => ProjectDocument][] = [
    [{ type: 'choice', id: 'node', decisionId: 'mood', options: [{ id: 'one', text: 'Stay', valueId: 'calm', condition: null }] }, withoutCalm],
    [{ type: 'choice', id: 'node', decisionId: 'clues', options: [{ id: 'one', text: 'Stay', valueId: 'key', condition: IS_CALM }] }, withoutCalm],
    [{ type: 'set', id: 'node', decisionId: 'mood', valueId: 'calm' }, withoutCalm],
    [{ type: 'unset', id: 'node', decisionId: 'clues', valueId: null }, withoutDecision('clues')],
    [{ type: 'unset', id: 'node', decisionId: 'mood', valueId: 'calm' }, withoutCalm],
    [{ type: 'count', id: 'node', counterId: 'trust', operation: 'add', amount: 1 }, withoutCounter('trust')],
    [{ type: 'copy', id: 'node', decisionId: 'mood', fromDecisionId: 'clues' }, withoutDecision('clues')],
    [{ type: 'list', id: 'node', listId: 'board', change: { type: 'shuffle' } }, withoutLists],
    [{ type: 'take', id: 'node', listId: 'board', end: 'first', into: { type: 'counter', counterId: 'cell' } }, withoutLists],
    [{ type: 'grid', id: 'node', counterId: 'cell', columns: 2, rows: 2, listId: 'board', characterId: null }, withoutLists],
    [{ type: 'draw', id: 'node', decisionId: 'mood', notInDecisionId: 'clues' }, withoutDecision('clues')],
    [{ type: 'gauge', id: 'node', counterId: 'trust', shown: null }, withoutCounter('trust')],
    [
        {
            type: 'gauge',
            id: 'node',
            counterId: null,
            shown: { maximum: { type: 'counter', counterId: 'money' }, place: 'top left', color: null, numbers: false, label: '' },
        },
        withoutCounter('money'),
    ],
    [
        {
            type: 'askNumber',
            id: 'node',
            counterId: 'trust',
            defaultAmount: 0,
            minimum: { type: 'amount', amount: 0 },
            maximum: { type: 'counter', counterId: 'money' },
        },
        withoutCounter('money'),
    ],
    [{ type: 'condition', id: 'node', branches: [{ id: 'first', condition: IS_CALM, nodes: [] }] }, withoutCalm],
    [{ type: 'definition', id: 'node', kind: 'decision', definedId: 'mood' }, withoutDecision('mood')],
    [{ type: 'definition', id: 'node', kind: 'counter', definedId: 'trust' }, withoutCounter('trust')],
    [{ type: 'definition', id: 'node', kind: 'style', definedId: 'whisper' }, withoutStyles],
    [
        {
            type: 'page',
            id: 'node',
            kind: 'narration',
            speakerId: null,
            text: 'A night.',
            commandsBefore: [],
            inlineCommands: [],
            styles: [{ start: 0, end: 1, styleId: 'whisper' }],
        },
        withoutStyles,
    ],
]

describe('refersOnlyToKnownDefinitions', () => {
    it.each(NODE_CASES)('knows a $type node while its definitions are there, not once one is removed', (node, remove) => {
        const project = namedProject()

        expect(refersOnlyToKnownDefinitions(chapterOf([node]), project)).toBe(true)
        expect(refersOnlyToKnownDefinitions(chapterOf([node]), remove(project))).toBe(false)
    })

    it('looks inside branches and loops', () => {
        const inner: StoredNode = { type: 'set', id: 'inner', decisionId: 'mood', valueId: 'calm' }
        const loop: StoredNode = { type: 'loop', id: 'loop', nodes: [inner] }

        expect(refersOnlyToKnownDefinitions(chapterOf([loop]), withoutCalm(namedProject()))).toBe(false)
    })

    it('checks the chapter\'s own condition, and the conditions it joins', () => {
        const condition: StoredCondition = {
            type: 'and',
            conditions: [{ type: 'counter', counterId: 'trust', operator: '>', amount: 1 }, IS_CALM],
        }

        expect(refersOnlyToKnownDefinitions(chapterOf([], condition), namedProject())).toBe(true)
        expect(refersOnlyToKnownDefinitions(chapterOf([], condition), withoutCounter('trust')(namedProject()))).toBe(false)
        expect(refersOnlyToKnownDefinitions(chapterOf([], condition), withoutCalm(namedProject()))).toBe(false)
    })

    it('needs nothing for nodes that refer to no definition', () => {
        const nodes: StoredNode[] = [{ type: 'ending', id: 'node', endingId: 'gone' }, { type: 'stage', id: 'stage', commands: [] }]
        const empty: ProjectDocument = { ...namedProject(), decisions: [], counters: [], styles: [], lists: [] }

        expect(refersOnlyToKnownDefinitions(chapterOf(nodes), empty)).toBe(true)
    })
})
