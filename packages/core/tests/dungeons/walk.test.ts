import { describe, expect, it } from 'vitest'
import {
    checkReferences,
    exploreStory,
    exportText,
    findPathTo,
    flattenStoredNodes,
    importText,
    mapSquares,
    parseSave,
    playerFormatVersion,
    stateFromSave,
    StoryRuntime,
    toSave,
    type PlayableStory,
} from '../../src/index'
import { isSquareSeen, withSquaresSeen } from '../../src/runtime/dungeonWalk'
import { required } from '../../src/shared/required'
import { monospaceLayout } from '../monospaceLayout'
import { storyFromText } from '../runtime/storyFromText'

/**
 * A cellar: the rats at R play once, the key at K opens the door L, the drain D is the way out.
 *
 *   column 1 2 3 4 5 6 7
 *   row 2  # S . R K . #
 *   row 3  # # # # # L #
 *   row 4  # D . . . . #
 */
const CELLAR = [
    '[dungeon: Cellar]',
    '# # # # # # #',
    '# S . R K . #',
    '# # # # # L #',
    '# D . . . . #',
    '# # # # # # #',
    '[end]',
    '[at R: play Rats, once]',
    '[at K: play Key, only if Key is not Found]',
    '[at L: door, locked until Key is Found, play Talking door]',
    '[at D: way out = Drain]',
    '[decision: Key = Lost | Found]',
    '# Down',
    'Down you go.',
    '[walk: Cellar from S facing east]',
    '[if: Cellar is Drain]',
    'Out by the drain.',
    '[end]',
    '[walk: Cellar]',
    'Back again.',
    '# Scene: Rats',
    'Rats!',
    '# Scene: Key',
    '[set: Key = Found]',
    'A key.',
    '# Scene: Talking door',
    'The door asks for a key.',
]

const MEMORY = { memoryIds: [], endingIds: [] }

/** The cellar with its decision and scenes, and no chapter. */
const DEFINED = [...CELLAR.slice(0, 12), ...CELLAR.slice(CELLAR.indexOf('# Scene: Rats'))]

function started(story: PlayableStory): StoryRuntime {
    const runtime = new StoryRuntime(story)

    runtime.start(0)
    return runtime
}

/** What the runtime shows: a page's text, or where the party stands at a walk, `4,2 east`. */
function shown(runtime: StoryRuntime): string {
    const { step, dungeons } = runtime.snapshot

    if (step.type === 'page') {
        return step.page.text
    }
    const party = step.type === 'walk' ? dungeons?.[step.dungeon.id] : undefined

    return party === undefined ? step.type : `${String(party.square.column)},${String(party.square.row)} ${party.facing}`
}

/** A runtime walking the cellar, past its first page. */
function walking(story = storyFromText(CELLAR)): StoryRuntime {
    const runtime = started(story)

    runtime.next()
    return runtime
}

const pageId = (story: PlayableStory, text: string) =>
    story.chapters.flatMap(chapter => flattenStoredNodes(chapter.nodes)).find(node => node.type === 'page' && node.text === text)?.id ?? ''

describe('walking a dungeon', () => {
    it('waits at the walk, on the start square facing the way written', () => {
        const runtime = walking()

        expect(runtime.snapshot.step.type).toBe('walk')
        expect(shown(runtime)).toBe('2,2 east')
    })

    it('steps, steps back and turns, and bumps into rock without moving', () => {
        const runtime = walking()

        expect(runtime.walk('forward')).toBe('stepped')
        expect(shown(runtime)).toBe('3,2 east')
        expect(runtime.walk('back')).toBe('stepped')
        expect(runtime.walk('back')).toBe('bumped')
        expect(shown(runtime)).toBe('2,2 east')
        expect(runtime.walk('turnLeft')).toBe('turned')
        expect(shown(runtime)).toBe('2,2 north')
        expect(runtime.walk('forward')).toBe('bumped')
        expect(runtime.walk('turnRight')).toBe('turned')
        expect(runtime.walk('turnRight')).toBe('turned')
        expect(shown(runtime)).toBe('2,2 south')
    })

    it('plays a mark’s scene on arriving, then comes back to the walk on the same square; a once mark plays once', () => {
        const runtime = walking()

        runtime.walk('forward')
        runtime.walk('forward')
        expect(shown(runtime)).toBe('Rats!')
        runtime.next()
        expect(shown(runtime)).toBe('4,2 east')
        runtime.walk('back')
        runtime.walk('forward')
        expect(shown(runtime)).toBe('4,2 east')
    })

    it('keeps a locked door shut, playing its scene, and opens it once its condition holds', () => {
        const runtime = walking()

        runtime.reachMark('L')
        expect(shown(runtime)).toBe('The door asks for a key.')
        runtime.next()
        // Walking on: the key, then the door.
        ;['forward', 'forward'].forEach(() => runtime.walk('forward'))
        runtime.next()
        runtime.walk('forward')
        expect(shown(runtime)).toBe('A key.')
        runtime.next()
        expect(runtime.walk('forward')).toBe('stepped')
        runtime.walk('turnRight')
        expect(runtime.walk('forward')).toBe('opened')
        expect(shown(runtime)).toBe('6,2 south')
        expect(runtime.walk('forward')).toBe('stepped')
        expect(shown(runtime)).toBe('6,3 south')
    })

    it('leaves by a way out, the dungeon’s decision holding it, and resumes there at a walk without a start', () => {
        const story = storyFromText(CELLAR)
        const runtime = walking(story)

        runtime.reachMark('K')
        runtime.next()
        runtime.reachMark('D')
        expect(shown(runtime)).toBe('Out by the drain.')
        expect(toSave(story, runtime.exportState(), '2026-12-19T10:00:00.000Z').decisions).toMatchObject({ Cellar: ['Drain'] })
        runtime.next()
        expect(shown(runtime)).toBe('2,4 east')
        expect(runtime.walk('forward')).toBe('stepped')
    })

    it('tells the log of the walk coming in, a mark and the way out, not of each step', () => {
        const runtime = walking()

        runtime.walk('forward')
        runtime.walk('forward')
        runtime.next()
        runtime.reachMark('D')
        runtime.next()
        const entries = runtime.backlog().map(entry => entry.type === 'walk'
            ? `walk ${entry.event} ${String(entry.square.column)},${String(entry.square.row)} ${entry.mark?.letter ?? '-'}`
            : entry.type)

        expect(entries).toEqual(['page', 'walk enter 2,2 -', 'walk mark 4,2 R', 'page', 'walk leave 2,4 D', 'page'])
    })

    it('goes back to where the party stood as the walk began, then to the stop before', () => {
        const runtime = walking()

        expect(runtime.canGoBack).toBe(true)
        runtime.walk('forward')
        runtime.walk('turnLeft')
        runtime.back()
        expect(shown(runtime)).toBe('2,2 east')
        runtime.back()
        expect(shown(runtime)).toBe('Down you go.')
    })

    it('goes back from a mark’s scene to the walk as the party arrived on the mark', () => {
        const runtime = walking()

        runtime.walk('forward')
        runtime.walk('forward')
        runtime.back()
        expect(shown(runtime)).toBe('4,2 east')
        runtime.walk('back')
        runtime.walk('forward')
        expect(shown(runtime)).toBe('Rats!')
    })

    it('notes the squares seen ahead and beside, up to rock', () => {
        const runtime = walking()
        const step = runtime.snapshot.step
        const seen = step.type === 'walk' ? runtime.snapshot.dungeons?.[step.dungeon.id]?.seen ?? '' : ''
        const index = (column: number, row: number) => (row - 1) * 7 + column - 1

        expect([index(2, 2), index(5, 2), index(2, 1), index(5, 3)].map(square => isSquareSeen(seen, square))).toEqual([true, true, true, true])
        expect([index(7, 2), index(2, 4)].map(square => isSquareSeen(seen, square))).toEqual([false, false])
        expect(isSquareSeen(withSquaresSeen('', [0, 13, 64]), 13)).toBe(true)
    })
})

describe('the dungeon map', () => {
    const mapOf = (runtime: StoryRuntime) => {
        const step = runtime.snapshot.step
        const party = step.type === 'walk' ? runtime.snapshot.dungeons?.[step.dungeon.id] : undefined

        return step.type === 'walk' && party !== undefined ? mapSquares(step.dungeon, party) : []
    }
    const keyFound = (story: PlayableStory) => {
        const key = required(story.project.decisions.find(decision => decision.name === 'Key'))

        return { type: 'decision', decisionId: key.id, valueIds: [required(key.values[1]).id] } as const
    }

    it('draws only the squares seen, the rest left unseen', () => {
        const [, row2 = [], row3 = [], row4 = []] = mapOf(walking())

        expect(row2).toEqual(['unseen', 'floor', 'floor', 'floor', 'floor', 'unseen', 'unseen'])
        expect(row3.slice(1, 5)).toEqual(['rock', 'rock', 'rock', 'rock'])
        expect(row4.every(square => square === 'unseen')).toBe(true)
    })

    /** The cellar seen by a candle holding `candle`, a count with decimals as the Candlewick Undercroft's; the rats light it to 3. */
    const byCandle = (candle: string) => walking(storyFromText([
        `[counter: Candle = ${candle}]`,
        '[dungeon: Cellar, seeing {Candle} squares]',
        ...CELLAR.slice(1, CELLAR.indexOf('Rats!')),
        '[set: Candle = 3]',
        ...CELLAR.slice(CELLAR.indexOf('Rats!')),
    ]))
    /** The squares of the cellar's map seen, `2,2`, row by row. */
    const seenOnMap = (runtime: StoryRuntime) => mapOf(runtime).flatMap((row, rowIndex) =>
        row.flatMap((square, columnIndex) => square === 'unseen' ? [] : [`${String(columnIndex + 1)},${String(rowIndex + 1)}`]))

    it('draws in the dark the party’s own squares and the walls within its reach, an open square beside it left unseen', () => {
        const runtime = byCandle('0.20')

        expect(runtime.snapshot.step).toMatchObject({ type: 'walk', sight: 0 })
        expect(seenOnMap(runtime)).toEqual(['2,1', '2,2', '2,3'])
        runtime.walk('turnRight')
        expect(seenOnMap(runtime)).toEqual(['2,1', '1,2', '2,2', '2,3'])
        runtime.walk('turnLeft')
        runtime.walk('forward')
        expect(seenOnMap(runtime)).toContain('3,2')
        expect(seenOnMap(runtime)).not.toContain('4,2')
    })

    it('draws the squares beside the party and one ahead by a candle of 1, and more once a scene lights it', () => {
        const runtime = byCandle('1.20')

        expect(runtime.snapshot.step).toMatchObject({ type: 'walk', sight: 1 })
        expect(seenOnMap(runtime)).toEqual(['2,1', '3,1', '2,2', '3,2', '2,3', '3,3'])
        runtime.walk('forward')
        runtime.walk('forward')
        expect(shown(runtime)).toBe('Rats!')
        runtime.next()
        expect(runtime.snapshot.step).toMatchObject({ type: 'walk', sight: 3 })
        expect(seenOnMap(runtime)).toContain('6,2')
    })

    it('draws a door with a lock as locked until the party opens it, then open', () => {
        const story = storyFromText(CELLAR)
        const runtime = walking(story)

        runtime.change({ type: 'party', square: { column: 6, row: 2 }, facing: 'south' })
        expect(shown(runtime)).toBe('6,2 south')
        expect(mapOf(runtime)[2]?.[5]).toBe('doorLocked')
        runtime.change(keyFound(story))
        expect(runtime.walk('forward')).toBe('opened')
        expect(mapOf(runtime)[2]?.[5]).toBe('doorOpen')
        expect(mapOf(runtime)[3]?.[5]).toBe('floor')
    })

    it('lets an author put the party on a floor square only, nothing playing there', () => {
        const runtime = walking()

        runtime.change({ type: 'party', square: { column: 4, row: 2 }, facing: 'west' })
        expect(shown(runtime)).toBe('4,2 west')
        runtime.change({ type: 'party', square: { column: 4, row: 3 }, facing: 'north' })
        runtime.change({ type: 'party', square: { column: 6, row: 3 }, facing: 'north' })
        expect(shown(runtime)).toBe('4,2 west')
        runtime.change({ type: 'party', facing: 'south' })
        runtime.change({ type: 'party', square: { column: 3, row: 2 } })
        expect(shown(runtime)).toBe('3,2 south')
    })
})

describe('a walk in saves and searches', () => {
    it('keeps where the party stands, faces and what it played in a save', () => {
        const story = storyFromText(CELLAR)
        const runtime = walking(story)

        runtime.walk('forward')
        runtime.walk('forward')
        runtime.next()
        runtime.walk('turnLeft')
        const save = required(parseSave(JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-19T10:00:00.000Z')))))

        expect(save.dungeons?.Cellar).toMatchObject({ square: '4,2', facing: 'north', played: ['4,2'] })
        const resumed = new StoryRuntime(story)

        expect(resumed.restoreState(stateFromSave(story, save, () => 0))).toBe('exact')
        expect(shown(resumed)).toBe('4,2 north')
        resumed.walk('turnRight')
        resumed.walk('back')
        resumed.walk('forward')
        expect(shown(resumed)).toBe('4,2 east')
    })

    it('resumes a save made in a mark’s scene, coming back to the walk after it', () => {
        const story = storyFromText(CELLAR)
        const runtime = walking(story)

        runtime.reachMark('R')
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, toSave(story, runtime.exportState(), '2026-12-19T10:00:00.000Z'), () => 0))
        expect(shown(resumed)).toBe('Rats!')
        resumed.next()
        expect(shown(resumed)).toBe('4,2 east')
    })

    it('moves the party off a square the map walled in since the save, and keeps the squares seen where they were on a wider map', () => {
        const saved = storyFromText(CELLAR)
        const runtime = walking(saved)

        runtime.walk('forward')
        expect(shown(runtime)).toBe('3,2 east')
        const save = required(parseSave(JSON.parse(JSON.stringify(toSave(saved, runtime.exportState(), '2026-12-19T10:00:00.000Z')))))
        // The map drawn again: a column of rock added on the right, and the square saved turned to rock.
        const redrawn = storyFromText(CELLAR.map(line => /^[#SRKLD.]( [#SRKLD.])+$/.test(line) ? `${line} #` : line)
            .map(line => line === '# S . R K . # #' ? '# S # R K . # #' : line))
        const resumed = new StoryRuntime(redrawn)
        const seenSquares = (seen: string, columns: number) =>
            Array.from({ length: columns * 5 }, (_, index) => index).filter(index => isSquareSeen(seen, index))
                .map(index => `${String(index % columns + 1)},${String(Math.floor(index / columns) + 1)}`)

        resumed.restoreState(stateFromSave(redrawn, save, () => 0))
        expect(shown(resumed)).toBe('2,2 east')
        const step = resumed.snapshot.step
        const party = required(step.type === 'walk' ? resumed.snapshot.dungeons?.[step.dungeon.id] : undefined)
        const savedSeen = seenSquares(required(save.dungeons?.Cellar).seen, 7)

        expect(savedSeen).toContain('6,2')
        expect(seenSquares(party.seen, 8)).toEqual(savedSeen)
    })

    it('refuses a save whose dungeon is not as a walk writes it', () => {
        const story = storyFromText(CELLAR)
        const save = toSave(story, walking(story).exportState(), '2026-12-19T10:00:00.000Z')

        expect(parseSave({ ...save, dungeons: { Cellar: { square: '0,2', facing: 'east', seen: '' } } })).toBeNull()
        expect(parseSave({ ...save, dungeons: { Cellar: { square: '2,2', facing: 'up', seen: '' } } })).toBeNull()
    })

    it('finds a page a mark plays, and draws the walk as one point, its marks the lines leaving it', () => {
        const story = storyFromText(CELLAR)

        expect(findPathTo(story, pageId(story, 'A key.'))?.moves.map(move => move.type === 'mark' ? move.letter : move.type)).toEqual(['K'])
        expect(findPathTo(story, pageId(story, 'Out by the drain.'))).not.toBeNull()
        const walkPoints = exploreStory(story, () => 0, MEMORY).progress.points.filter(point => point.chapterId === story.project.chapterOrder[0])

        expect(walkPoints.length).toBeGreaterThan(0)
        expect(walkPoints.flatMap(point => point.taken.map(taken => taken.optionId))).toContain('D')
    })

    it('draws no point for a walk played as a game, as for a choice', () => {
        const story = storyFromText(CELLAR.map(line => line === '[walk: Cellar from S facing east]' ? '[game mode]\n[walk: Cellar from S facing east]' : line))
        const explored = exploreStory(story, () => 0, MEMORY)

        expect(explored.progress.points.filter(point => point.chapterId === story.project.chapterOrder[0])).toEqual([])
        expect(findPathTo(story, pageId(story, 'Out by the drain.'))).not.toBeNull()
    })
})

describe('writing a walk', () => {
    const problemsOf = (lines: readonly string[]) => {
        const result = importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

        return [...result.problems, ...checkReferences(result)].map(problem => `${problem.code} ${problem.subject ?? ''}`)
    }

    it('writes back as written, and needs Datajack 3.13', () => {
        const story = storyFromText(CELLAR)
        const written = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(written).toContain('[walk: Cellar from S facing east]')
        expect(written).toContain('[walk: Cellar]')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
    })

    it('reports an unknown dungeon, a start letter not on its map, a facing that is no compass point, and a walk that does not read', () => {
        // Walking from S, so that S is no letter without a sentence.
        const dungeon = [...DEFINED, '[walk: Cellar from S]']

        expect(problemsOf([...dungeon, '[walk: Attic]'])).toEqual(['unknownDungeon Attic'])
        expect(problemsOf([...dungeon, '[walk: Cellar from Q facing east]'])).toEqual(['unknownWalkStart Q'])
        expect(problemsOf([...dungeon, '[walk: Cellar from S facing up]'])).toEqual(['invalidFacing up'])
        expect(problemsOf([...dungeon, '[walk: Cellar facing east]'])).toEqual(['invalidWalk Cellar facing east'])
        expect(problemsOf([...dungeon, '[walk]'])).toEqual(['invalidWalk '])
    })

    it('warns about a letter no sentence describes only when no walk starts there', () => {
        const dungeon = DEFINED

        expect(problemsOf(dungeon)).toEqual(['markWithoutSentence S'])
        expect(problemsOf([...dungeon, '[walk: Cellar from S]'])).toEqual([])
        const result = importText(dungeon.join('\n'), { layout: monospaceLayout, locale: 'en' })

        const known = { name: 'cellar', letters: ['S'], startLetters: ['S'], rows: [], doorLetters: [] }

        expect(checkReferences(result, { decisions: [], dungeons: [known] })).toEqual([])
    })
})

describe('a mark reached whose scene waits', () => {
    /** The cellar walked to the rats' square, their scene held back. */
    function atTheRats() {
        const runtime = new StoryRuntime(storyFromText(CELLAR))

        runtime.start(0)
        runtime.next()
        runtime.walk('forward', true)
        expect(runtime.isArriving).toBe(false)
        runtime.walk('forward', true)
        return runtime
    }
    const square = (runtime: StoryRuntime) => Object.values(runtime.snapshot.dungeons ?? {})[0]?.square

    it('shows the party on the mark, then plays its scene once asked, once', () => {
        const runtime = atTheRats()

        expect([runtime.snapshot.step.type, square(runtime), runtime.isArriving]).toEqual(['walk', { column: 4, row: 2 }, true])
        runtime.arrive()
        expect(runtime.snapshot.step).toMatchObject({ type: 'page', page: { text: 'Rats!' } })
        expect(runtime.isArriving).toBe(false)
        runtime.next()
        runtime.arrive()
        expect([runtime.snapshot.step.type, square(runtime)]).toEqual(['walk', { column: 4, row: 2 }])
    })

    it('plays a locked door’s scene at once, the party having no square to be seen reaching', () => {
        const runtime = new StoryRuntime(storyFromText([
            '[decision: Riddle = right | wrong]', '[dungeon: Gate]', '# # # #', '# S R #', '# # # #', '[end]',
            '[at R: door, locked until Riddle is right, play Face]', '# In', '[walk: Gate from S facing east]', '# Scene: Face', 'Who goes?',
        ]))

        runtime.start(0)
        expect(runtime.walk('forward', true)).toBe('locked')
        expect(runtime.isArriving).toBe(false)
        expect(runtime.snapshot.step).toMatchObject({ type: 'page', page: { text: 'Who goes?' } })
    })

    it('plays it before another command, and gives it up going back', () => {
        const walked = atTheRats()

        expect(walked.walk('forward')).toBeNull()
        expect(walked.snapshot.step).toMatchObject({ type: 'page', page: { text: 'Rats!' } })

        const back = atTheRats()

        back.back()
        expect(back.isArriving).toBe(false)
        back.arrive()
        expect(square(back)).toEqual({ column: 2, row: 2 })
    })
})
