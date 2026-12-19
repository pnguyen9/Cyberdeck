import { describe, expect, it } from 'vitest'
import { checkReferences, importText, type ImportResult } from '../../src/index'
import { monospaceLayout } from '../monospaceLayout'

const importLines = (lines: readonly string[]) => importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

/** Each problem as `line code subject`, those of the references included. */
const problemsOf = (lines: readonly string[], scenes: readonly string[] = []) => {
    const result = importLines(lines)

    return [...result.problems, ...checkReferences(result, { decisions: [], scenes: scenes.map(name => ({ name, plays: [] })) })]
        .map(problem => `${String(problem.line)} ${problem.code}${problem.subject === undefined ? '' : ` ${problem.subject}`}`)
}

const UNDERCROFT = [
    '[dungeon: Undercroft]',
    '# # # # # # # # #',
    '# S . . # . . . #',
    '# . # . + . R . #',
    '# . # . # . . . #',
    '# C . . # # L # #',
    '# # # . . . . D #',
    '# # # # # T # # #',
    '[end]',
    '[at R: play Rats in the wax, once]',
    '[at C: play Old crate, only if Crate is not Opened]',
    '[at L: door, locked until Brass key is Found, play Talking door]',
    '[at D: way out = Drain]',
    '[at T: way out = Trapdoor]',
    '[decision: Crate = Closed | Opened]',
    '[decision: Brass key = Lost | Found]',
    '# Scene: Rats in the wax',
    'Rats.',
    '# Scene: Old crate',
    'A crate.',
    '# Scene: Talking door',
    'A door speaks.',
]

const dungeonOf = (result: ImportResult) => result.dungeons?.[0]

describe('reading a dungeon', () => {
    it('reads the map without its spaces, and a sentence for each mark', () => {
        const result = importLines(UNDERCROFT)
        const dungeon = dungeonOf(result)

        expect(dungeon?.name).toBe('Undercroft')
        expect(dungeon?.rows.map(row => row.squares)).toEqual(['#########', '#S..#...#', '#.#.+.R.#', '#.#.#...#', '#C..##L##', '###....D#', '#####T###'])
        expect(dungeon?.rows[0]?.sourceLine).toBe(2)
        expect(dungeon?.marks).toEqual([
            { sourceLine: 10, letter: 'R', play: 'Rats in the wax', once: true },
            {
                sourceLine: 11,
                letter: 'C',
                play: 'Old crate',
                condition: { type: 'is', decision: 'Crate', value: 'Opened', negated: true },
            },
            {
                sourceLine: 12,
                letter: 'L',
                door: true,
                lockedUntil: { type: 'is', decision: 'Brass key', value: 'Found', negated: false },
                play: 'Talking door',
            },
            { sourceLine: 13, letter: 'D', wayOut: 'Drain' },
            { sourceLine: 14, letter: 'T', wayOut: 'Trapdoor' },
        ])
    })

    it('reports nothing for a dungeon drawn well, but the letter only a walk names', () => {
        expect(problemsOf(UNDERCROFT)).toEqual(['3 markWithoutSentence S'])
    })

    it('reads rows starting with # as rows, not headings, and keeps the dungeon with the definitions of no chapter', () => {
        const result = importLines(UNDERCROFT)

        expect(result.chapters).toEqual([])
        expect(result.scenes.map(scene => scene.title)).toEqual(['Rats in the wax', 'Old crate', 'Talking door'])
    })

    it('reads a map written without spaces, and blank lines inside it', () => {
        const result = importLines(['[dungeon: Cell]', '#####', '', '#S.D#', '#####', '[end]', '[at S: play Wake]', '[at D: way out = Door]'])

        expect(dungeonOf(result)?.rows.map(row => row.squares)).toEqual(['#####', '#S.D#', '#####'])
    })

    it('reads the corner of a small map after the name, and reports a corner that is none', () => {
        const inTheMiddle = ['[dungeon: Undercroft, map in the middle]', '# S . T #', '[end]', '[at S: play Rats]', '[at T: way out = Trapdoor]']

        expect(dungeonOf(importLines(['[dungeon: Undercroft,  map Bottom  left]', '# S #', '[end]'])))
            .toMatchObject({ name: 'Undercroft', mapCorner: 'bottom left' })
        expect(dungeonOf(importLines(UNDERCROFT))?.mapCorner).toBeUndefined()
        expect(problemsOf(inTheMiddle, ['Rats'])).toEqual(['1 invalidMapCorner in the middle'])
    })

    it('makes the decision named like the dungeon, its ways out the values', () => {
        const result = importLines([...UNDERCROFT, '# Chapter', '[if: Undercroft is Trapdoor]', 'Out.', '[end]'])

        expect(checkReferences(result, { decisions: [], scenes: [] }).map(problem => problem.code)).not.toContain('unknownDecisionValue')
        expect(checkReferences(result).filter(problem => problem.code === 'unknownDecision')).toEqual([])
    })
})

describe('reporting a dungeon drawn wrong', () => {
    const cell = (rows: readonly string[], sentences: readonly string[] = ['[at S: play Wake]', '[at D: way out = Door]']) =>
        problemsOf(['[dungeon: Cell]', ...rows, '[end]', ...sentences, '# Scene: Wake', 'Awake.'])

    it.each([
        ['an unknown character', ['# # # # #', '# S . D x', '# # # # #'], ['3 unknownSquare x']],
        ['a small letter', ['#####', '#s.D#', '#####'], ['3 unknownSquare s', '6 markNotDrawn S', '7 wayOutUnreachable D']],
        ['rows of different lengths', ['#####', '#S.D#', '####'], ['4 raggedDungeon Cell']],
        ['a door not between two floors', ['#####', '#S.D#', '#+###'], ['4 doorNotBetweenFloors 2,3']],
        ['a way out nobody reaches', ['#####', '#S#D#', '#####'], ['7 wayOutUnreachable D']],
    ])('%s', (_name, rows, problems) => {
        expect(cell(rows)).toEqual(problems)
    })

    it('reports a letter said and not drawn, said twice, or drawn and not said', () => {
        expect(cell(['#####', '#S.D#', '#.Q.#', '#####'], ['[at S: play Wake]', '[at D: way out = Door]', '[at D: way out = Gate]', '[at Z: play Wake]']))
            .toEqual(['9 markSaidTwice D', '10 markNotDrawn Z', '4 markWithoutSentence Q'])
    })

    it('warns about a dungeon with no way out', () => {
        expect(cell(['####', '#S.#', '####'], ['[at S: play Wake]'])).toEqual(['1 noWayOut Cell'])
    })

    it('reports a map never closed, an empty one, one without a name, and a name drawn twice', () => {
        expect(problemsOf(['[dungeon: Cell]', '# S #'])).toEqual(['1 unclosedDungeon Cell', '1 noWayOut Cell', '2 markWithoutSentence S'])
        expect(problemsOf(['[dungeon: Cell]', '[end]'])).toEqual(['1 emptyDungeon Cell'])
        expect(problemsOf(['[dungeon]', 'Text.'])).toEqual(['1 invalidDungeon'])
        expect(problemsOf(['[dungeon: Cell]', '#D#', '[end]', '[at D: way out = Out]', '[dungeon: cell]', '#D#', '[end]', '[at D: way out = Out]']))
            .toContain('5 duplicateDungeon cell')
    })

    it.each([
        ['nothing it does', '[at D: once]', '4 invalidMark D: once'],
        ['a phrase it does not know', '[at D: way out = Out, loudly]', '4 invalidMark D: way out = Out, loudly'],
        ['locked without a door', '[at D: way out = Out, locked until Key is Found]', '4 invalidMark D: way out = Out, locked until Key is Found'],
        ['a phrase twice', '[at D: play Wake, play Sleep]', '4 invalidMark D: play Wake, play Sleep'],
        ['no letter', '[at: way out = Out]', '4 invalidMark way out = Out'],
        ['a word for a letter', '[at Door: way out = Out]', '4 invalidMark Door: way out = Out'],
        ['a condition that does not read', '[at D: way out = Out, only if Key]', '4 invalidCondition Key'],
    ])('reports a mark saying %s', (_name, sentence, problem) => {
        expect(problemsOf(['[dungeon: Cell]', '#D#', '[end]', sentence, '# Scene: Wake', 'Awake.'])).toContain(problem)
    })

    it.each([
        ['a square the party never stands on', '[view: Cell 1,1 facing east = wall]', '4 viewNotOnFloor 1,1'],
        ['a dungeon not drawn above', '[view: Vault 2,1 facing east = wall]', '4 unknownDungeon Vault'],
        ['no compass point', '[view: Cell 2,1 facing up = wall]', '4 invalidFacing up'],
        ['no square', '[view: Cell facing east = wall]', '4 invalidView Cell facing east = wall'],
    ])('reports a view from %s', (_name, sentence, problem) => {
        expect(problemsOf(['[dungeon: Cell]', '#D#', '[end]', sentence, '[at D: way out = Out]'])).toContain(problem)
    })

    it('reports a mark before any dungeon', () => {
        expect(problemsOf(['[at D: way out = Out]'])).toEqual(['1 markWithoutDungeon D: way out = Out'])
    })

    it('reports a scene, a decision or a value the marks name and nothing declares', () => {
        expect(problemsOf(['[dungeon: Cell]', '#SD#', '[end]', '[at S: play Nap, only if Mood is calm]', '[at D: way out = Out]'])).toEqual([
            '4 unknownScene Nap',
            '4 unknownDecision Mood',
        ])
        expect(problemsOf(['[decision: Cell = In | Out]', '[dungeon: Cell]', '#SD#', '[end]', '[at S: play Nap]', '[at D: way out = Gone]'], ['Nap']))
            .toEqual(['6 unknownDecisionValue Cell: Gone'])
    })
})
