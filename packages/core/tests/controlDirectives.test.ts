import { describe, expect, it } from 'vitest'
import { importText, type ImportResult, type StoryNode } from '../src/index'
import { CONTROL_HANDLERS } from '../src/importer/controlDirectives'
import { CONTROL_DIRECTIVE_NAMES } from '../src/importer/readControl'
import { monospaceLayout } from './monospaceLayout'

const importLines = (lines: string[]) => importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

/** Each problem as `code` or `code: subject`, the line apart. */
const problemsOf = (imported: ImportResult) =>
    imported.problems.map(problem => problem.subject === undefined ? problem.code : `${problem.code}: ${problem.subject}`)

const nodesOf = (imported: ImportResult): StoryNode[] => imported.chapters.flatMap(chapter => chapter.nodes)

interface ControlCase {
    lines: string[]
    problems: string[]
    /** The nodes of every chapter, each with at least these properties. */
    nodes?: object[]
    /** Properties the import result has at least. */
    result?: object
}

/**
 * One family of control directives: each case is imported alone, then its problems, its nodes and
 * what it declares are compared with those expected.
 */
function describeFamily(family: string, cases: Record<string, ControlCase>) {
    describe(family, () => {
        it.each(Object.entries(cases))('%s', (_name, { lines, problems, nodes, result }) => {
            const imported = importLines(lines)

            expect(problemsOf(imported)).toEqual(problems)

            if (nodes !== undefined) {
                expect(nodesOf(imported)).toMatchObject(nodes)
            }

            if (result !== undefined) {
                expect(imported).toMatchObject(result)
            }
        })
    })
}

describeFamily('declarations', {
    'a decision': {
        lines: ['[decision multi lasting: Mood = calm | angry]'],
        problems: [],
        nodes: [{ type: 'definition', kind: 'decision', name: 'Mood' }],
        result: { decisions: [{ sourceLine: 1, name: 'Mood', values: ['calm', 'angry'], multiple: true, lasting: true }] },
    },
    'a decision without values': { lines: ['[decision: Mood]'], problems: ['invalidDecision: Mood'], nodes: [] },
    'a counter': {
        lines: ['[counter lasting: Money = 10.50]'],
        problems: [],
        nodes: [{ type: 'definition', kind: 'counter', name: 'Money' }],
        result: { counters: [{ sourceLine: 1, name: 'Money', initial: 10.5, decimals: 2, lasting: true }] },
    },
    'a counter of no number': { lines: ['[counter: Trust = lots]'], problems: ['invalidCounter: Trust = lots'], nodes: [] },
    'a list': {
        lines: ['[list: Hand = cat | dog]', '[list: Queue]'],
        problems: [],
        nodes: [],
        result: { lists: [{ sourceLine: 1, name: 'Hand', items: ['cat', 'dog'] }, { sourceLine: 2, name: 'Queue', items: [] }] },
    },
    'a list without a name': { lines: ['[list: = cat]'], problems: ['invalidList: = cat'] },
    'a list of nothing': { lines: ['[list:]'], problems: ['invalidList'] },
    'a character sharing pictures': {
        lines: ['[character: card1 = card]'],
        problems: [],
        result: { sharedPictures: [{ sourceLine: 1, name: 'card1', from: 'card' }] },
    },
    'a character sharing its own pictures': { lines: ['[character: Card = card]'], problems: ['invalidSharedPictures: Card = card'] },
    'a character sharing nothing': { lines: ['[character:]'], problems: ['invalidSharedPictures'] },
    'what is shown': {
        lines: ['[shown: Bag, Trust]', '[shown after an ending: Endings]', '[shown while not zero: Coins]', '[shown: ,]'],
        problems: [],
        result: {
            shown: [
                { sourceLine: 1, names: ['Bag', 'Trust'], when: 'always' },
                { sourceLine: 2, names: ['Endings'], when: 'afterAnEnding' },
                { sourceLine: 3, names: ['Coins'], when: 'whileNotZero' },
            ],
        },
    },
})

describeFamily('values', {
    'a set': { lines: ['[set: Mood = calm]'], problems: [], nodes: [{ type: 'set', decision: 'Mood', value: 'calm' }] },
    'a set without a value': { lines: ['[set: Mood]'], problems: ['invalidSet: Mood'], nodes: [] },
    'an unset': {
        lines: ['[unset: Mood]', '[unset: Mood = calm]'],
        problems: [],
        nodes: [{ type: 'unset', decision: 'Mood', value: null }, { type: 'unset', decision: 'Mood', value: 'calm' }],
    },
    'an unset of nothing': { lines: ['[unset:]'], problems: ['invalidUnset: '], nodes: [] },
    'an addition': {
        lines: ['[add: Trust]', '[add: Money -{Bet}]'],
        problems: [],
        nodes: [{ type: 'add', counter: 'Trust', amount: 1 }, { type: 'add', counter: 'Money', amount: 0, from: { counter: 'Bet', factor: -1 } }],
    },
    'a value added to a list': { lines: ['[add: Queue = {Cell}]'], problems: [], nodes: [{ type: 'listAdd', list: 'Queue', value: '{Cell}' }] },
    'an addition of nothing': { lines: ['[add:]'], problems: ['invalidAdd'], nodes: [] },
    'an addition of no number': { lines: ['[add: Trust 1.123456789]'], problems: ['invalidAdd: Trust 1.123456789'], nodes: [] },
    'a shuffle': { lines: ['[shuffle: Deck]'], problems: [], nodes: [{ type: 'shuffle', list: 'Deck' }] },
    'a shuffle of nothing': { lines: ['[shuffle:]'], problems: ['invalidList'], nodes: [] },
    'a take': {
        lines: ['[take: Card = last of Deck]'],
        problems: [],
        nodes: [{ type: 'take', into: 'Card', end: 'last', list: 'Deck' }],
    },
    'a take of no end': { lines: ['[take: Card = middle of Deck]'], problems: ['invalidTake: Card = middle of Deck'], nodes: [] },
    'an asked name': {
        lines: ['[ask: Name = Alex]', '[ask: Nickname]'],
        problems: [],
        nodes: [{ type: 'ask', name: 'Name', defaultName: 'Alex' }, { type: 'ask', name: 'Nickname', defaultName: null }],
    },
    'an asked name of nothing': { lines: ['[ask:]'], problems: ['invalidAsk'], nodes: [] },
    'an asked number': {
        lines: ['[ask number: Bet = 10, from 1 to {Money}]'],
        problems: [],
        nodes: [{
            type: 'askNumber',
            counter: 'Bet',
            defaultAmount: 10,
            decimals: 0,
            minimum: { type: 'amount', amount: 1 },
            maximum: { type: 'counter', counter: 'Money' },
        }],
    },
    'an asked number of no number': { lines: ['[ask number: Bet = lots]'], problems: ['invalidAskNumber: Bet = lots'], nodes: [] },
    'a gauge': {
        lines: ['[gauge: HP / 10 top right red numbers = Health]'],
        problems: [],
        nodes: [{
            type: 'gauge',
            counter: 'HP',
            shown: { maximum: { type: 'amount', amount: 10 }, place: 'top right', color: 'red', numbers: true, label: 'Health' },
        }],
    },
    'a gauge taken away': { lines: ['[gauge: none]'], problems: [], nodes: [{ type: 'gauge', counter: null, shown: null }] },
    'a gauge of a word not understood': { lines: ['[gauge: HP / 10 sideways]'], problems: ['gaugeWord: sideways'], nodes: [] },
})

describeFamily('choices', {
    'a choice': {
        lines: ['[choice: Answer 10s below]', '> Yes [timeout]'],
        problems: [],
        nodes: [{ type: 'choice', decision: 'Answer', timeLimitMs: 10000, below: true, options: [{ text: 'Yes', value: 'A', timeout: true }] }],
    },
    'a choice of a decision whose name ends in below': {
        lines: ['[decision: Look below = Yes | No]', '[choice: Look below]', '> Yes'],
        problems: [],
        nodes: [{ type: 'definition' }, { type: 'choice', decision: 'Look below', options: [{ text: 'Yes', value: 'A' }] }],
    },
    'a choice without a decision': { lines: ['[choice:]'], problems: ['missingDecisionName'], nodes: [] },
    'a choice as a street': {
        lines: ['[choice: Visit As A Street Of shop front, buttons stay]', '> The well = Well'],
        problems: [],
        nodes: [{ type: 'choice', decision: 'Visit', buttonsStay: true, street: 'shop front', options: [{ text: 'The well', value: 'Well' }] }],
    },
    'a street without its pictures': {
        lines: ['[choice: Visit as a street]', '> The well = Well'],
        problems: ['invalidStreet: Visit as a street'],
        nodes: [{ type: 'choice', decision: 'Visit', options: [{ text: 'The well', value: 'Well' }] }],
    },
    'a street below or timed': {
        lines: ['[choice: Visit below as a street of shopfront]', '> The well = Well', '[choice: Go 10s as a street of shopfront]', '> In = In [timeout]'],
        problems: ['invalidStreet: Visit below as a street of shopfront', 'invalidStreet: Go 10s as a street of shopfront'],
    },
    'a grid': {
        lines: ['[choice: Cell grid 4 × {Rows} from Board with tile, marking Flag]', '> Pick a cell'],
        problems: [],
        nodes: [{ type: 'grid', counter: 'Cell', columns: 4, rows: 'Rows', list: 'Board', character: 'tile', marking: 'Flag', caption: 'Pick a cell' }],
    },
    'a grid edge to edge': {
        lines: ['[choice: Cell grid 9 × 9 from Board with tile, edge to edge, marking Flag]'],
        problems: [],
        nodes: [{ type: 'grid', counter: 'Cell', columns: 9, rows: 9, list: 'Board', character: 'tile', marking: 'Flag', edgeToEdge: true }],
    },
    'a grid edge to edge after its marking': {
        lines: ['[choice: Cell grid 9 × 9 from Board, marking Flag, edge to edge]'],
        problems: [],
        nodes: [{ type: 'grid', counter: 'Cell', columns: 9, rows: 9, list: 'Board', character: null, marking: 'Flag', edgeToEdge: true }],
    },
    'a grid too wide': { lines: ['[choice: Cell grid 99 × 4 from Board]'], problems: ['invalidGrid: Cell grid 99 × 4 from Board'], nodes: [] },
    'a grid of no size': { lines: ['[choice: Cell grid from Board]'], problems: ['invalidGrid: Cell grid from Board'], nodes: [] },
    'a timeout outside an option': { lines: ['[timeout]'], problems: ['timeoutOutsideOption'] },
})

describeFamily('blocks', {
    'a condition': {
        lines: ['[if: Mood is calm]', '[play: Calm]', '[else if: Trust > 2]', '[play: Trusting]', '[else]', '[play: Other]', '[end if]'],
        problems: [],
        nodes: [{
            type: 'condition',
            branches: [
                { condition: { type: 'is', decision: 'Mood', value: 'calm' }, nodes: [{ type: 'play', scene: 'Calm' }] },
                { condition: { type: 'compare', counter: 'Trust', amount: 2 }, nodes: [{ type: 'play', scene: 'Trusting' }] },
                { condition: null, nodes: [{ type: 'play', scene: 'Other' }] },
            ],
        }],
    },
    'a condition not understood': { lines: ['[if: Mood]', '[end]'], problems: ['invalidCondition: Mood'] },
    'an else without if': { lines: ['[else]'], problems: ['elseWithoutIf'] },
    'a branch after else': { lines: ['[if: Mood is calm]', '[else]', '[else if: Mood is angry]', '[end]'], problems: ['branchAfterElse'] },
    'an end without if': { lines: ['[end]'], problems: ['endWithoutIf'] },
    'an unclosed condition': { lines: ['[if: Mood is calm]'], problems: ['unclosedIf'] },
    'a loop with a break': {
        lines: ['[loop]', '[break]', '[end]'],
        problems: [],
        nodes: [{ type: 'loop', nodes: [{ type: 'break' }] }],
    },
    'a break outside a loop': { lines: ['[break]'], problems: ['breakOutsideLoop'], nodes: [] },
    'an unclosed loop': { lines: ['[loop]'], problems: ['unclosedLoop', 'endlessLoop'] },
    'a chapter condition': {
        lines: ['# One', '[only if: seen ending Good]', 'Text.'],
        problems: [],
        result: { chapters: [{ title: 'One', sourceLine: 1, condition: { type: 'endingSeen', ending: 'Good', negated: false }, nodes: [{ type: 'page' }] }] },
    },
    'a chapter condition not understood': { lines: ['# One', '[only if: Mood]', 'Text.'], problems: ['invalidCondition: Mood'] },
    'a chapter condition after text': { lines: ['# One', 'Text.', '[only if: Mood is calm]'], problems: ['onlyIfMisplaced'] },
    'a chapter condition in a scene': { lines: ['# Scene: Calm', '[only if: Mood is calm]'], problems: ['onlyIfMisplaced'] },
})

describeFamily('story marks', {
    'a scene played': { lines: ['[play: Calm]'], problems: [], nodes: [{ type: 'play', scene: 'Calm' }] },
    'a scene of no name played': { lines: ['[play:]'], problems: ['missingSceneName'], nodes: [] },
    'an ending': {
        lines: ['[ending: Good = The good ending]', '[ending: Bad]'],
        problems: ['unreachable'],
        nodes: [{ type: 'ending', name: 'Good', shownAs: 'The good ending' }, { type: 'ending', name: 'Bad' }],
    },
    'an ending of no name': { lines: ['[ending:]'], problems: ['missingEndingName'], nodes: [] },
    'a memory': {
        lines: ['[remember: Rain]', '[forget: Rain]'],
        problems: [],
        nodes: [{ type: 'remember', name: 'Rain' }, { type: 'remember', name: 'Rain', forget: true }],
    },
    'a memory of no name': { lines: ['[remember:]', '[forget:]'], problems: ['missingMemoryName', 'missingMemoryName'], nodes: [] },
    'a jump': { lines: ['[label: Top]', '[jump: Top]'], problems: ['noJumps: label', 'noJumps: jump'], nodes: [] },
})

describe('control directives', () => {
    it('are each read by a handler of their family', () => {
        expect(Object.keys(CONTROL_HANDLERS).sort()).toEqual([...CONTROL_DIRECTIVE_NAMES].sort())
    })

    it('place the stage directives pending above them first', () => {
        const imported = importLines(['[background: Park]', '[set: Mood = calm]'])

        expect(nodesOf(imported).map(node => node.type)).toEqual(['stage', 'set'])
    })

    it('leave stage directives pending above a declaration', () => {
        const imported = importLines(['[background: Park]', '[decision: Mood = calm | angry]', 'Text.'])

        expect(nodesOf(imported).map(node => node.type)).toEqual(['definition', 'page'])
    })
})
