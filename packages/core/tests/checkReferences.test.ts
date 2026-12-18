import { describe, expect, it } from 'vitest'
import { checkReferences, importText, type KnownNames } from '../src/index'
import { monospaceLayout } from './monospaceLayout'

const problemsOf = (lines: string[], knownNames?: KnownNames) =>
    checkReferences(importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' }), knownNames)

describe('checkReferences', () => {
    it('accepts references to declared decisions and values, ignoring case', () => {
        expect(problemsOf([
            '[decision: Confession = Accept | Refuse]',
            '[if: confession is ACCEPT]',
            'Yes.',
            '[end]',
            '[set: Confession = Refuse]',
        ])).toEqual([])
    })

    it('reports an unknown decision', () => {
        expect(problemsOf(['[if: Mood is Happy]', 'Smile.', '[end]'])).toEqual([
            { severity: 'error', code: 'unknownDecision', line: 1, subject: 'Mood' },
        ])
    })

    it('checks what [unset] takes away: the decision, and the value when one is named', () => {
        expect(
            problemsOf(['[decision: Confession = Accept | Refuse]', '[unset: Confession]', '[unset: Confession = Maybe]', '[unset: Mood]']),
        ).toEqual([
            { severity: 'error', code: 'unknownDecisionValue', line: 3, subject: 'Confession: Maybe', nameAndValue: { name: 'Confession', value: 'Maybe' } },
            { severity: 'error', code: 'unknownDecision', line: 4, subject: 'Mood' },
        ])
    })

    it('reports an unknown value of a known decision', () => {
        expect(problemsOf(['[decision: Confession = Accept | Refuse]', '[set: Confession = Maybe]'])).toEqual([
            { severity: 'error', code: 'unknownDecisionValue', line: 2, subject: 'Confession: Maybe', nameAndValue: { name: 'Confession', value: 'Maybe' } },
        ])
    })

    it('lets a choice declare its decision, with the option values', () => {
        expect(problemsOf(['[choice: Answer]', '> Yes', '> No = Never', '[if: Answer is A or Answer is Never]', 'Ok.', '[end]'])).toEqual([])
        expect(problemsOf(['[choice: Answer]', '> Yes', '> No', '[if: Answer is C]', 'Ok.', '[end]'])).toEqual([
            { severity: 'error', code: 'unknownDecisionValue', line: 4, subject: 'Answer: C', nameAndValue: { name: 'Answer', value: 'C' } },
        ])
    })

    it('merges the values of several choices on the same undeclared decision', () => {
        expect(
            problemsOf(['[choice: Path]', '> Left', '[choice: Path]', '> Up = Up', '[if: Path is A or Path is Up]', 'Ok.', '[end]']),
        ).toEqual([])
    })

    it('reports a choice offering a value its declared decision does not have', () => {
        expect(problemsOf(['[decision: Confession = Accept | Refuse]', '[choice: Confession]', '> Maybe = Perhaps'])).toEqual([
            {
                severity: 'error',
                code: 'unknownDecisionValue',
                line: 3,
                subject: 'Confession: Perhaps',
                nameAndValue: { name: 'Confession', value: 'Perhaps' },
            },
        ])
    })

    it('reports a decision declared twice', () => {
        expect(problemsOf(['[decision: Mood = Happy]', '[decision: mood = Sad]'])).toEqual([
            { severity: 'error', code: 'duplicateDecision', line: 2, subject: 'mood' },
        ])
    })

    it('reports unknown scenes, scenes named twice, and scenes that would play themselves', () => {
        expect(problemsOf([
            '[play: Small talk]',
            '[play: Nowhere]',
            '# Scene: Small talk',
            '[play: Echo]',
            '# Scene: Echo',
            '[play: small talk]',
            '# Scene: ECHO',
            'Again.',
        ])).toEqual([
            { severity: 'error', code: 'unknownScene', line: 2, subject: 'Nowhere' },
            { severity: 'error', code: 'sceneCallsItself', line: 4, subject: 'Echo' },
            { severity: 'error', code: 'sceneCallsItself', line: 6, subject: 'small talk' },
            { severity: 'error', code: 'duplicateScene', line: 7, subject: 'ECHO' },
        ])
    })

    it('knows the scenes of the project, and what they play', () => {
        const knownNames: KnownNames = { decisions: [], scenes: [{ name: 'Caught', plays: [] }, { name: 'Loop', plays: ['Back'] }] }

        expect(problemsOf(['[play: caught]'], knownNames)).toEqual([])
        expect(problemsOf(['# Scene: Back', '[play: Loop]'], knownNames)).toEqual([
            { severity: 'error', code: 'sceneCallsItself', line: 2, subject: 'Loop' },
        ])
    })

    it('reports styles used but never declared, and styles declared twice; a property alone needs no declaration', () => {
        expect(
            problemsOf([
                '[style: Whisper = italic, grey]',
                '[style: whisper = bold]',
                '[style: whisper]Psst. [style: bold]Loud. [style: Yell]Louder.',
            ]),
        ).toEqual([
            { severity: 'error', code: 'duplicateStyle', line: 2, subject: 'whisper' },
            { severity: 'error', code: 'unknownStyle', line: 3, subject: 'Yell' },
        ])
        expect(problemsOf(['[style: Whisper]Psst.'], { decisions: [], styles: ['whisper'] })).toEqual([])
    })

    it('checks the conditions of options too', () => {
        expect(problemsOf(['[choice: Where]', '> Home [if: Mood is Happy]', '> Out'])).toEqual([
            { severity: 'error', code: 'unknownDecision', line: 2, subject: 'Mood' },
        ])
    })

    it('checks references inside every branch', () => {
        expect(
            problemsOf(['[decision: Mood = Happy]', '[if: Mood is Happy]', '[else]', '[if: Weather is Rain]', 'Wet.', '[end]', '[end]']),
        ).toEqual([{ severity: 'error', code: 'unknownDecision', line: 4, subject: 'Weather' }])
    })

    it('accepts names the project already has', () => {
        const knownNames: KnownNames = { decisions: [{ name: 'Confession', values: ['Accept', 'Refuse'] }] }

        expect(problemsOf(['[if: Confession is Refuse]', 'Sad.', '[end]'], knownNames)).toEqual([])
    })

    it('leaves invalid conditions to the import, which already reported them', () => {
        expect(problemsOf(['[if: nonsense]', '[end]'])).toEqual([])
    })
})

describe('a value given to a decision or a counter', () => {
    it('keeps the name and the value apart, even when the name holds a colon', () => {
        expect(problemsOf(['[counter: Act: one]', '[set: Act: one = many]'])).toEqual([
            { severity: 'error', code: 'counterNeedsNumber', line: 2, subject: 'Act: one: many', nameAndValue: { name: 'Act: one', value: 'many' } },
        ])
        expect(problemsOf(['[counter: Coins]', '[add: Coins 0.5]'])).toEqual([
            { severity: 'error', code: 'counterTooPrecise', line: 2, subject: 'Coins: 0.5', suggestion: '0', nameAndValue: { name: 'Coins', value: '0.5' } },
        ])
    })
})

describe('memories and endings', () => {
    const check = (lines: string[], knownNames?: Parameters<typeof checkReferences>[1]) =>
        checkReferences(importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' }), knownNames).map(
            problem => `${problem.code} ${String(problem.subject)}`,
        )

    it('may be tested before the place that names them', () => {
        expect(check(['[if: remembered Secret or seen ending Gone]', 'Hm.', '[end]', '[remember: Secret]', '[ending: Gone]'])).toEqual([])
    })

    it('named nowhere are typos', () => {
        expect(check(['[if: remembered Secrte]', 'Hm.', '[end]', '[remember: Secret]'])).toEqual(['unknownMemory Secrte'])
        expect(check(['[if: not seen ending Gnoe]', 'Hm.', '[end]'])).toEqual(['unknownEnding Gnoe'])
    })

    it('may be named in chapters already in the project', () => {
        expect(
            check(['[if: remembered Secret and seen ending Gone]', 'Hm.', '[end]'], { decisions: [], memories: ['secret'], endings: ['Gone'] }),
        ).toEqual([])
    })
})

describe('every problem the check reports', () => {
    const report = (lines: string[], knownNames?: KnownNames) =>
        checkReferences(importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' }), knownNames).map(problem =>
            `${String(problem.line)} ${problem.code} ${String(problem.subject)}${problem.suggestion === undefined ? '' : ` → ${problem.suggestion}`}`)

    it.each<[string, string[], KnownNames | undefined, string[]]>([
        [
            'a decision declared in another chapter',
            ['[decision: Mood = Calm]'],
            { decisions: [{ name: 'Mood', values: [], declaredIn: 'Two' }] },
            ['1 duplicateDecision Mood → Two'],
        ],
        [
            'a declaration dropping a value still used',
            ['[decision: Clues = Map]'],
            { decisions: [{ name: 'Clues', values: ['Key'], declaredIn: null, usedValues: ['Key'] }] },
            ['1 decisionValueStillUsed Clues: Key'],
        ],
        ['a counter declared twice', ['[counter: Fear]', '[counter: fear]'], undefined, ['2 duplicateCounter fear']],
        [
            'a counter declared in another chapter',
            ['[counter: Fear]'],
            { decisions: [], counters: [{ name: 'Fear', declaredIn: 'Two' }] },
            ['1 duplicateCounter Fear → Two'],
        ],
        ['a counter named like a declared decision', ['[decision: Mood = Calm]', '[add: Mood]'], undefined, ['1 counterNamedLikeDecision Mood']],
        ['a counter named like a choice', ['[counter: Path]', '[choice: Path]', '> Left'], undefined, ['2 counterNamedLikeDecision Path']],
        ['a counter named like a decision of the project', ['[add: Mood]'], { decisions: [{ name: 'Mood', values: [] }] }, ['1 counterNamedLikeDecision Mood']],
        [
            'a counter of the project named like a decision of the project',
            ['Hi.'],
            { decisions: [{ name: 'Mood', values: [] }], counters: [{ name: 'Mood' }] },
            ['1 counterNamedLikeDecision mood'],
        ],
        [
            'a clock counter changed',
            ['[set: hour = 3]', '[add: time away 5]', '[ask number: now = 1]'],
            undefined,
            ['1 clockReadOnly hour', '2 clockReadOnly time away', '3 clockReadOnly now'],
        ],
        ['a value in a tag showing no picture', ['[decision: Mood = calm]', '[music: {Mood}]'], undefined, ['2 tagValueNotHere music: {Mood}']],
        ['a counter in a picture tag', ['[counter: Coins]', '[bg: {Coins}]'], undefined, ['2 tagValueNeedsDecision Coins']],
        ['an unknown decision in a picture tag', ['[marie: {Mod}]', 'Hi.'], undefined, ['2 unknownDecision Mod']],
        [
            'a style neither declared, a property nor a class',
            ['[style: Loud]Hey.', '[style: shout]Hey.'],
            { decisions: [], styleClasses: ['shout'] },
            ['1 unknownStyle Loud'],
        ],
        [
            'a style declared in another chapter',
            ['[style: Whisper = italic]'],
            { decisions: [], styles: [{ name: 'Whisper', declaredIn: 'Two' }] },
            ['1 duplicateStyle Whisper → Two'],
        ],
        ['a list place in a condition naming no counter', ['[list: Board = 2 × none]', '[if: Board Cel is x]', '[end]'], undefined, ['2 unknownCounter Cel']],
        [
            'a list value in a condition naming nothing',
            ['[list: Board = 2 × none]', '[if: Board 1 is {Nothing}]', '[end]'],
            undefined,
            ['2 unknownValue Nothing'],
        ],
        [
            'a list size compared to no counter',
            ['[list: Board = 2 × none]', '[if: Board size < {Cut}]', '[end]', '[if: Board size is {Cut}]', '[end]'],
            undefined,
            ['2 unknownCounter Cut', '4 unknownCounter Cut'],
        ],
        ['a list place in a condition from 0', ['[list: Board = 2 × none]', '[if: Board 0 is x]', '[end]'], undefined, ['2 unknownCounter 0']],
        ['a counter tested for a word', ['[counter: Fear]', '[if: Fear is many]', '[end]'], undefined, ['2 counterNeedsNumber Fear: many']],
        ['a counter tested against another unknown', ['[counter: Fear]', '[if: Fear is {Dread}]', '[end]'], undefined, ['2 unknownCounter Dread']],
        [
            'a counter tested against a list place naming no counter',
            ['[counter: Fear]', '[list: Board = 2 × none]', '[if: Fear is {Board Cel}]', '[end]'],
            undefined,
            ['3 unknownCounter Cel'],
        ],
        ['a counter tested with too many decimals', ['[counter: Fear]', '[if: Fear is 1.5]', '[end]'], undefined, ['2 counterTooPrecise Fear: 1.5 → 0']],
        ['an unknown counter compared', ['[if: Courage > 2]', '[end]'], undefined, ['1 unknownCounter Courage']],
        ['a counter compared to an unknown one', ['[counter: Money]', '[if: Money > {Bt}]', '[end]'], undefined, ['2 unknownCounter Bt']],
        ['a counter compared with too many decimals', ['[counter: Money]', '[if: Money > 1.5]', '[end]'], undefined, ['2 counterTooPrecise Money: 1.5 → 0']],
        ['a chapter condition', ['# Two', '[only if: Mood is Happy]', 'Hi.'], undefined, ['2 unknownDecision Mood']],
        ['a list place given a value naming no counter', ['[list: Board = 2 × none]', '[set: Board Cel = x]'], undefined, ['2 unknownCounter Cel']],
        ['a list place given an unknown value', ['[list: Board = 2 × none]', '[set: Board 1 = {Nothing}]'], undefined, ['2 unknownValue Nothing']],
        ['a decision copied from an unknown one', ['[set: Mood = {Weather}]'], undefined, ['1 unknownDecision Mood', '1 unknownDecision Weather']],
        [
            'a decision copied from a counter',
            ['[decision: Mood = calm]', '[counter: Coins]', '[set: Mood = {Coins}]'],
            undefined,
            ['3 tagValueNeedsDecision Coins'],
        ],
        ['a counter set to a word', ['[counter: Fear]', '[set: Fear = a lot]'], undefined, ['2 counterNeedsNumber Fear: a lot']],
        [
            'a counter set to a random number with too many decimals',
            ['[counter: Roll]', '[set: Roll = random 1 6.5]'],
            undefined,
            ['2 counterTooPrecise Roll: random 1 6.5 → 0'],
        ],
        [
            'a decision drawn at random, or not in another, unknown',
            ['[set: Card = random]', '[decision: Seen = One]', '[set: Seen = random not in Gone]'],
            undefined,
            ['1 unknownDecision Card', '3 unknownDecision Gone'],
        ],
        ['an amount added from an unknown counter', ['[counter: Money]', '[add: Money -{Bet}]'], undefined, ['2 unknownCounter Bet']],
        ['an amount added with too many decimals', ['[counter: Coins]', '[add: Coins 0.5]'], undefined, ['2 counterTooPrecise Coins: 0.5 → 0']],
        [
            'a number asked for with bounds too precise or naming no counter',
            ['[counter: Bet]', '[ask number: Bet = 1, from 0.5 to {Mony}]'],
            undefined,
            ['2 counterTooPrecise Bet: 0.5 → 0', '2 unknownCounter Mony'],
        ],
        [
            'a gauge of an unknown counter, and its maximum',
            ['[gauge: Health / {Most}]', 'Hi.'],
            undefined,
            ['1 unknownCounter Health', '1 unknownCounter Most'],
        ],
        ['a gauge maximum too precise', ['[counter: HP]', '[gauge: HP / 10.5]', 'Hi.'], undefined, ['2 counterTooPrecise HP: 10.5 → 0']],
        [
            'a grid of an unknown list, sized by unknown counters',
            ['[choice: Cell grid {Wide} × {High} from Tiles]'],
            undefined,
            ['1 unknownList Tiles', '1 unknownCounter Wide', '1 unknownCounter High'],
        ],
        [
            'a shuffle or an addition to an unknown list',
            ['[shuffle: Bord]', '[add: Queue = {Nothing}]'],
            undefined,
            ['1 unknownList Bord', '2 unknownList Queue', '2 unknownValue Nothing'],
        ],
        ['a take from an unknown list, into nothing known', ['[take: Card = first of Deck]'], undefined, ['1 unknownList Deck', '1 invalidTake Card']],
        ['an unset list is left alone', ['[list: Board = 2 × none]', '[unset: Board]'], undefined, []],
        ['an unset counter', ['[counter: Fear]', '[unset: Fear]'], undefined, ['2 unsetCounter Fear']],
        [
            'an unset of an unknown value, or of an unknown decision',
            ['[decision: Mood = calm]', '[unset: Mood = sad]', '[unset: Weather]'],
            undefined,
            ['2 unknownDecisionValue Mood: sad', '3 unknownDecision Weather'],
        ],
        ['a memory forgotten that nothing remembers', ['[forget: Rain]'], undefined, ['1 unknownMemory Rain']],
        ['a name shown that is nothing', ['[shown: Trsut]', 'Hi.'], undefined, ['1 unknownShown Trsut']],
        [
            'a value naming nothing kept, and a name asked taken',
            ['[counter: Hour]', '[ask: Hour]', 'At {Hour}, {Nobody} came.'],
            undefined,
            ['2 askedNameTaken Hour', '3 unknownValue Nobody'],
        ],
        [
            'a counter or a decision named as a name asked elsewhere',
            ['[counter: Hero]', '[add: Hero]', '[set: Name = x]'],
            { decisions: [], askedNames: ['Hero', 'Name'] },
            ['1 nameIsAsked Hero', '3 unknownDecision Name', '3 nameIsAsked Name'],
        ],
    ])('%s', (_title, lines, knownNames, expected) => {
        expect(report(lines, knownNames)).toEqual(expected)
    })
})
