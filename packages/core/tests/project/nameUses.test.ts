import { describe, expect, it } from 'vitest'
import type { StoredCondition, StoredDungeon, StoredNode } from '../../src/format/storyFormat'
import { nameKey, recordNodeUses, useRecorders, type IndexedName, type UseRecorder } from '../../src/project/nameUses'
import { namedProject } from '../namedProject'

/** A recorder writing each call as a line: what a node asks to record, without an index. */
function loggingRecorder(): { recorder: UseRecorder; log: string[] } {
    const log: string[] = []
    const recorder: UseRecorder = {
        use: (kind, id, role, details = {}) => {
            const marks = [details.withElse === true ? 'else' : undefined, details.readWhole === true ? 'whole' : undefined]

            log.push([kind, id, role, details.valueId, ...marks].filter(word => word !== undefined).join(' '))
        },
        shown: texts => { log.push(`shown ${texts.join(' | ')}`) },
        listRead: (place, value) => { log.push(`listRead ${JSON.stringify(place)} ${JSON.stringify(value)}`) },
        givenAnyValue: decisionId => { log.push(`any ${decisionId}`) },
        copied: (decisionId, fromDecisionId) => { log.push(`copied ${decisionId} from ${fromDecisionId}`) },
        tested: (condition, withElse = false) => { log.push(`tested ${condition.type}${withElse ? ' else' : ''}`) },
        walked: dungeonId => { log.push(`walked ${dungeonId}`) },
        stoppedWalking: value => { log.push(`stopped ${value}`) },
    }

    return { recorder, log }
}

const IS_CALM: StoredCondition = { type: 'is', decisionId: 'mood', valueId: 'calm', negated: false }

const NODE_CASES: readonly [StoredNode, string[]][] = [
    [{ type: 'definition', id: 'node', kind: 'counter', definedId: 'trust' }, ['counter trust declared']],
    [
        {
            type: 'choice',
            id: 'node',
            decisionId: 'mood',
            options: [{ id: 'one', text: 'Stay {Trust}', valueId: 'calm', condition: IS_CALM }, { id: 'two', text: 'Go', valueId: 'angry', condition: null }],
        },
        ['shown Stay {Trust} | Go', 'decision mood chosen calm', 'tested is', 'decision mood chosen angry'],
    ],
    [
        { type: 'condition', id: 'node', branches: [{ id: 'first', condition: IS_CALM, nodes: [] }, { id: 'else', condition: null, nodes: [] }] },
        ['tested is else'],
    ],
    [{ type: 'condition', id: 'node', branches: [{ id: 'first', condition: IS_CALM, nodes: [] }] }, ['tested is']],
    [{ type: 'set', id: 'node', decisionId: 'mood', valueId: 'calm' }, ['decision mood set calm']],
    [
        { type: 'count', id: 'node', counterId: 'trust', operation: 'add', amount: 0, from: { counterId: 'money', factor: 1 } },
        ['counter trust changed', 'counter money tested whole'],
    ],
    [
        {
            type: 'count',
            id: 'node',
            counterId: 'trust',
            operation: 'set',
            amount: 0,
            fromItem: { listId: 'board', place: { type: 'number', number: 1 } },
        },
        ['counter trust changed', 'listRead {"type":"number","number":1} null'],
    ],
    [
        {
            type: 'list',
            id: 'node',
            listId: 'board',
            change: { type: 'set', place: { type: 'counter', counterId: 'cell' }, value: { type: 'text', text: 'cat' } },
        },
        ['listRead {"type":"counter","counterId":"cell"} {"type":"text","text":"cat"}'],
    ],
    [
        { type: 'list', id: 'node', listId: 'board', change: { type: 'add', value: { type: 'decision', decisionId: 'mood' } } },
        ['listRead null {"type":"decision","decisionId":"mood"}'],
    ],
    [{ type: 'list', id: 'node', listId: 'board', change: { type: 'shuffle' } }, []],
    [{ type: 'take', id: 'node', listId: 'board', end: 'first', into: { type: 'counter', counterId: 'cell' } }, ['counter cell changed']],
    [{ type: 'take', id: 'node', listId: 'board', end: 'last', into: { type: 'decision', decisionId: 'mood' } }, ['any mood']],
    [
        {
            type: 'grid',
            id: 'node',
            caption: 'Pick {Cell}',
            markCounterId: 'money',
            counterId: 'cell',
            columns: 4,
            rows: 4,
            columnsFrom: 'trust',
            listId: 'board',
            characterId: null,
        },
        ['counter cell changed', 'counter money changed', 'shown Pick {Cell}', 'counter trust tested whole'],
    ],
    [{ type: 'copy', id: 'node', decisionId: 'mood', fromDecisionId: 'clues' }, ['copied mood from clues']],
    [{ type: 'draw', id: 'node', decisionId: 'mood', notInDecisionId: 'clues' }, ['any mood', 'decision clues tested whole']],
    [{ type: 'draw', id: 'node', decisionId: 'mood', notInDecisionId: null }, ['any mood']],
    [
        {
            type: 'gauge',
            id: 'node',
            counterId: 'trust',
            shown: { maximum: { type: 'counter', counterId: 'money' }, place: 'top left', color: null, numbers: false, label: '{Mood}' },
        },
        ['shown {Mood}', 'counter trust shown', 'counter money shown'],
    ],
    [{ type: 'gauge', id: 'node', counterId: null, shown: null }, ['shown ']],
    [
        {
            type: 'askNumber',
            id: 'node',
            counterId: 'trust',
            defaultAmount: 0,
            minimum: { type: 'amount', amount: 0 },
            maximum: { type: 'counter', counterId: 'money' },
        },
        ['counter trust changed', 'counter money shown'],
    ],
    [{ type: 'unset', id: 'node', decisionId: 'clues', valueId: 'key' }, ['decision clues unset key']],
    [{ type: 'unset', id: 'node', decisionId: 'clues', valueId: null }, ['decision clues unset']],
    [{ type: 'ending', id: 'node', endingId: 'empty' }, ['ending empty reached']],
    [{ type: 'remember', id: 'node', memoryId: 'kept' }, ['memory kept remembered']],
    [{ type: 'remember', id: 'node', memoryId: 'kept', forget: true }, ['memory kept forgotten']],
    [{ type: 'play', id: 'node', sceneId: 'caught' }, ['scene caught played']],
    [
        {
            type: 'page',
            id: 'node',
            kind: 'narration',
            speakerId: null,
            text: 'A {Mood} night.',
            commandsBefore: [],
            inlineCommands: [],
            styles: [{ start: 0, end: 1, styleId: 'whisper' }, { start: 2, end: 3, styleId: 'whisper' }],
        },
        ['shown A {Mood} night.', 'style whisper used'],
    ],
    [{ type: 'stage', id: 'node', commands: [] }, []],
    [{ type: 'ask', id: 'node', askedNameId: 'hero' }, []],
    [{ type: 'loop', id: 'node', nodes: [{ type: 'ending', id: 'inner', endingId: 'empty' }] }, []],
    [{ type: 'break', id: 'node' }, []],
    [{ type: 'walk', id: 'node', dungeonId: 'cellar' }, ['walked cellar']],
]

describe('recordNodeUses', () => {
    it.each(NODE_CASES)('records the names %j uses', (node, expected) => {
        const { recorder, log } = loggingRecorder()

        recordNodeUses(node, recorder)
        expect(log).toEqual(expected)
    })

    it('has a case for every type of node', () => {
        expect(new Set(NODE_CASES.map(([node]) => node.type)).size).toBe(22)
    })
})

/** A dungeon whose marks play a scene, test a decision and a counter, and give its own decision a value by its way out. */
const CELLAR: StoredDungeon = {
    id: 'cellar',
    name: 'Cellar',
    decisionId: 'mood',
    rows: ['#####', '#SRD#', '#####'],
    marks: [
        { letter: 'R', sceneId: 'rats', once: true, condition: IS_CALM },
        { letter: 'D', door: { lockedUntil: { type: 'counter', counterId: 'trust', operator: '>=', amount: 2 } } },
        { letter: 'E', wayOutValueId: 'angry' },
    ],
}

describe('useRecorders', () => {
    function indexed() {
        const project = { ...namedProject(), dungeons: [CELLAR] }
        const names = new Map<string, IndexedName>(
            [
                ...project.decisions.map(entry => ['decision', entry] as const),
                ...project.counters.map(entry => ['counter', entry] as const),
                ['scene', { id: 'rats', name: 'Rats' }] as const,
                ['dungeon', CELLAR] as const,
            ].map(([kind, entry]) => [nameKey(kind, entry.id), { kind, id: entry.id, name: entry.name, uses: [] }]),
        )
        const recorderAt = useRecorders(project, names)
        const uses = (key: string) => names.get(key)?.uses

        return { recorderAt, uses }
    }

    it('records a use at its document and node, with its details, and nothing for a name not indexed', () => {
        const { recorderAt, uses } = indexed()

        recorderAt('chapter', 'node').use('decision', 'mood', 'set', { valueId: 'calm' })
        recorderAt('chapter', null).use('memory', 'kept', 'tested')
        expect(uses('decision:mood')).toEqual([{ role: 'set', documentId: 'chapter', nodeId: 'node', valueId: 'calm' }])
    })

    it('reads names shown in braces once each, a place of a list by the counter naming it', () => {
        const { recorderAt, uses } = indexed()

        recorderAt('chapter', 'node').shown(['{mood} and {Mood}', '{Board Cell}', '{Hero}'])
        expect(uses('decision:mood')).toEqual([{ role: 'shown', documentId: 'chapter', nodeId: 'node' }])
        expect(uses('counter:cell')).toEqual([{ role: 'shown', documentId: 'chapter', nodeId: 'node' }])
    })

    it('reads counters of a list as tested and decisions as shown', () => {
        const { recorderAt, uses } = indexed()

        recorderAt('chapter', 'node').listRead({ type: 'counter', counterId: 'cell' }, { type: 'decision', decisionId: 'mood' })
        expect(uses('counter:cell')).toEqual([{ role: 'tested', documentId: 'chapter', nodeId: 'node', readWhole: true }])
        expect(uses('decision:mood')).toEqual([{ role: 'shown', documentId: 'chapter', nodeId: 'node' }])
    })

    it('gives a decision each of its values', () => {
        const { recorderAt, uses } = indexed()

        recorderAt('chapter', 'node').givenAnyValue('mood')
        expect(uses('decision:mood')?.map(entry => entry.valueId)).toEqual(['calm', 'angry'])
    })

    it('gives a decision copied from another the values both have, by name, or none in particular when they share none', () => {
        const project = namedProject()
        const names = new Map<string, IndexedName>([...project.decisions, { id: 'tone', name: 'Tone' }]
            .map(({ id, name }) => [nameKey('decision', id), { kind: 'decision', id, name, uses: [] }]))
        const tone = { id: 'tone', name: 'Tone', multiple: false, values: [{ id: 'soft', name: 'Calm' }, { id: 'loud', name: 'loud' }] }
        const recorder = useRecorders({ ...project, decisions: [...project.decisions, tone] }, names)('chapter', 'node')

        recorder.copied('tone', 'mood')
        recorder.copied('clues', 'mood')
        const place = { documentId: 'chapter', nodeId: 'node' }

        expect(names.get('decision:tone')?.uses).toEqual([{ role: 'set', ...place, valueId: 'soft' }])
        expect(names.get('decision:clues')?.uses).toEqual([{ role: 'set', ...place }])
        expect(names.get('decision:mood')?.uses[0]).toEqual({ role: 'tested', ...place, readWhole: true })
    })

    it('reads the counter a list\'s size is compared with', () => {
        const { recorderAt, uses } = indexed()

        recorderAt('chapter', 'node').tested({ type: 'listSize', listId: 'board', operator: '<', amount: 0, otherCounterId: 'cell' })
        expect(uses('counter:cell')).toEqual([{ role: 'tested', documentId: 'chapter', nodeId: 'node', readWhole: true }])
    })

    it('tests every part of a condition, a decision tested beside an [else] marked so', () => {
        const { recorderAt, uses } = indexed()
        const recorder = recorderAt('chapter', 'node')

        recorder.tested({
            type: 'and',
            conditions: [
                IS_CALM,
                { type: 'or', conditions: [{ type: 'counter', counterId: 'trust', operator: '<', amount: 0, otherCounterId: 'money' }] },
                { type: 'listItem', listId: 'board', place: { type: 'counter', counterId: 'cell' }, value: { type: 'text', text: 'cat' }, negated: false },
            ],
        }, true)
        expect(uses('decision:mood')).toEqual([{ role: 'tested', documentId: 'chapter', nodeId: 'node', valueId: 'calm', withElse: true }])
        expect([...(uses('counter:trust') ?? []), ...(uses('counter:money') ?? []), ...(uses('counter:cell') ?? [])].map(entry => entry.role))
            .toEqual(['tested', 'tested', 'tested'])
    })

    it('records a walk as walking its dungeon, and what each mark uses at the walk, with the mark’s letter', () => {
        const { recorderAt, uses } = indexed()

        recorderAt('chapter', 'walk').walked('cellar')
        const at = { documentId: 'chapter', nodeId: 'walk' }

        expect(uses('dungeon:cellar')).toEqual([{ role: 'walked', ...at }])
        expect(uses('scene:rats')).toEqual([{ role: 'played', ...at, mark: 'R' }])
        expect(uses('decision:mood')).toEqual([
            { role: 'tested', ...at, valueId: 'calm', mark: 'R' },
            { role: 'set', ...at, valueId: 'angry', mark: 'E' },
        ])
        expect(uses('counter:trust')).toEqual([{ role: 'tested', ...at, mark: 'D' }])
    })
})
