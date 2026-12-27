import { describe, expect, it } from 'vitest'
import {
    assetsUsedBy,
    assignAsset,
    checkProjectDocument,
    checkReferences,
    dungeonPictures,
    exportText,
    importText,
    matchAssetFile,
    mirroredPieceName,
    playerFormatVersion,
    standingCharacter,
    StoryRuntime,
    unusedNames,
    wallPieceName,
} from '../../src/index'
import { dungeonSightReach, fadingLight, isWallPieceName, MAXIMUM_SIGHT, OWN_DOORWAY, squaresMadeOut } from '../../src/format/wallSets'
import { isSquareSeen } from '../../src/runtime/dungeonWalk'
import { required } from '../../src/shared/required'
import { monospaceLayout } from '../monospaceLayout'
import { storyFromText } from '../runtime/storyFromText'

/** A cellar walled in stone, seeing as far as the candle's counter says, a barrel standing at B. */
const CELLAR = [
    '[counter: Candle = 2]',
    '[dungeon: Cellar, walls of stone, seeing {Candle} squares]',
    '# # # # # #',
    '# S . B D #',
    '# # # # # #',
    '[end]',
    '[at B: show barrel]',
    '[at D: way out = Drain]',
    '# Down',
    '[walk: Cellar from S facing east]',
    'Out.',
]

/** Each error of a text as `line code subject`, those of the references included. */
function problemsOf(lines: readonly string[]): string[] {
    const result = importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

    return [...result.problems, ...checkReferences(result)].filter(problem => problem.severity === 'error')
        .map(problem => `${String(problem.line)} ${problem.code}${problem.subject === undefined ? '' : ` ${problem.subject}`}`)
}

describe('wall sets and sight, read and written', () => {
    const story = storyFromText(CELLAR)
    const { project } = story
    const cellar = required(project.dungeons?.[0])
    const characterNamed = (name: string) => required(project.characters.find(character => character.name === name))

    it('reads the wall set, the sight and the picture a mark shows, each a phrase after the name', () => {
        expect(cellar.name).toBe('Cellar')
        expect(cellar.wallSetId).toBe(characterNamed('stone').id)
        expect(cellar.sightFrom).toBe(required(project.counters.find(counter => counter.name === 'Candle')).id)
        expect(cellar.marks[0]).toEqual({ letter: 'B', showCharacterId: characterNamed('barrel').id })
        expect(characterNamed('barrel').expressions.map(expression => expression.name)).toEqual(['normal'])
        expect(characterNamed('stone').expressions).toEqual([])
    })

    it('keeps the wall set, the picture standing in a square and the sight’s counter as used, which nothing offers to forget', () => {
        const unused = unusedNames(project, story.chapters).map(entry => entry.name)

        expect(unused.filter(name => ['stone', 'barrel', 'normal', 'Candle'].includes(name))).toEqual([])
    })

    it('writes them back as written, and passes the check of a project read back', () => {
        const text = exportText(project, story.chapters, { declareDecisions: true, scenes: [] })

        expect(text).toContain('[dungeon: Cellar, walls of stone, seeing {Candle} squares]')
        expect(text).toContain('[at B: show barrel]')
        expect(checkProjectDocument(JSON.parse(JSON.stringify(project)), 'project')).toEqual(project)
    })

    it('reads a sight written as a number, one square in the singular', () => {
        const lines = ['[dungeon: Cave, seeing 1 square]', '# S D #', '[end]', '[at D: way out = Out]', '# Go', '[walk: Cave from S facing east]']
        const cave = required(storyFromText(lines).project.dungeons?.[0])

        expect(cave).toMatchObject({ name: 'Cave', sight: 1 })
        expect(exportText(storyFromText(lines).project, [], { declareDecisions: true, scenes: [] })).toContain('[dungeon: Cave, seeing 1 square]')
    })

    it('reports a phrase that does not read, a sight out of reach and a counter no story declares', () => {
        const map = ['# S D #', '[end]', '[at D: way out = Out]']

        expect(problemsOf(['[dungeon: Cave, walls of]', ...map])).toEqual(['1 invalidDungeonPhrase walls of'])
        expect(problemsOf([`[dungeon: Cave, seeing ${String(MAXIMUM_SIGHT + 1)} squares]`, ...map])).toEqual(['1 invalidDungeonPhrase seeing 6 squares'])
        expect(problemsOf(['[dungeon: Cave, walls of stone, walls of brick]', ...map])).toEqual(['1 invalidDungeonPhrase walls of brick'])
        expect(problemsOf(['[dungeon: Cave, seeing {Torch} squares]', ...map])).toEqual(['1 unknownCounter Torch'])
    })

    it('reads a mark that only shows a picture, and refuses one showing twice', () => {
        expect(problemsOf(['[dungeon: Cave]', '# S B D #', '[end]', '[at B: show barrel, show crate]', '[at D: way out = Out]']))
            .toEqual(['4 invalidMark B: show barrel, show crate'])
    })
})

describe('a picture standing in a square only if a condition holds', () => {
    const lines = [
        '[decision: Barrel = Whole | Broken]',
        ...CELLAR.map(line => line === '[at B: show barrel]' ? '[at B: show barrel only if Barrel is Whole, "It creaks.", once]' : line),
    ]
    const story = storyFromText(lines)
    const mark = required(story.project.dungeons?.[0]?.marks.find(candidate => candidate.letter === 'B'))

    it('keeps the condition apart from the one the line is said under, and the picture stands while it holds', () => {
        expect(mark.showCondition).toMatchObject({ type: 'is' })
        expect(mark.condition).toBeUndefined()
        expect(standingCharacter(mark, () => true)).toBe(mark.showCharacterId)
        expect(standingCharacter(mark, () => false)).toBeNull()
    })

    it('writes it back after the picture’s name, keeps it in a project read back, and counts the decision as tested', () => {
        const text = exportText(story.project, story.chapters, { declareDecisions: true, scenes: [] })

        expect(text).toContain('show barrel only if Barrel is Whole')
        expect(checkProjectDocument(JSON.parse(JSON.stringify(story.project)), 'project')).toEqual(story.project)
        expect(unusedNames(story.project, story.chapters).map(entry => entry.name)).not.toContain('Whole')
    })

    it('reports a condition that does not read, or names nothing the story declares', () => {
        const map = ['[dungeon: Cave]', '# S B D #', '[end]', '[at D: way out = Out]']

        expect(problemsOf([...map, '[at B: show barrel only if Barrel is]'])).toEqual(['5 invalidCondition Barrel is'])
        expect(problemsOf([...map, '[at B: show barrel only if Lid is Open]'])).toEqual(['5 unknownDecision Lid'])
    })

    it('warns of an only if between commas on a square with nothing for it to tell, suggesting the picture’s own', () => {
        const warningsOf = (mark: string) => importText(['[dungeon: Cave]', '# S B D #', '[end]', '[at D: way out = Out]', mark].join('\n'), {
            layout: monospaceLayout,
            locale: 'en',
        }).problems.filter(problem => problem.severity === 'warning').map(({ code, subject, suggestion }) => [code, subject, suggestion])

        expect(warningsOf('[at B: show barrel, only if Lid is Open]')).toEqual([['markConditionUnused', 'Lid is Open', 'barrel']])
        expect(warningsOf('[at B: named The pantry, only if Lid is Open]')).toEqual([['markConditionUnused', 'Lid is Open', undefined]])
        expect(warningsOf('[at B: show barrel, "It creaks.", only if Lid is Open]')).toEqual([])
        expect(warningsOf('[at B: show barrel only if Lid is Open]')).toEqual([])
    })
})

describe('the pieces of a wall set', () => {
    it('are named by face, lane and depth, a door before them, the right ones mirroring the left', () => {
        expect(wallPieceName({ face: 'front', depth: 2, lane: 0, door: 'none' })).toBe('front 2')
        expect(wallPieceName({ face: 'front', depth: 1, lane: -1, door: 'closed' })).toBe('door front left 1')
        expect(wallPieceName({ face: 'front', depth: 3, lane: 2, door: 'none' })).toBe('front far right 3')
        expect(wallPieceName({ face: 'side', depth: 0, lane: -1, door: 'none' })).toBe('left 0')
        expect(wallPieceName({ face: 'side', depth: 1, lane: 2, door: 'closed' })).toBe('door far right 1')
        expect(wallPieceName({ face: 'front', depth: 2, lane: 0, door: 'open' })).toBe('open door front 2')
        expect(wallPieceName(OWN_DOORWAY)).toBe('open door front 0')
        expect(mirroredPieceName('open door left 1')).toBe('open door right 1')
        expect(mirroredPieceName('door front far left 2')).toBe('door front far right 2')
        expect(mirroredPieceName('far left 3')).toBe('far right 3')
        expect(mirroredPieceName('right 1')).toBe('left 1')
        expect(mirroredPieceName('front 1')).toBe('front 1')
    })

    it('are those a view may hold, as far as the farthest sight', () => {
        expect(['backdrop', 'Front-Left_2', 'door left 0', `front ${String(MAXIMUM_SIGHT)}`, 'far-left-1', 'door far right 4'].map(isWallPieceName))
            .toEqual([true, true, true, true, true, true])
        expect(['open-door-front-0', 'open door front left 1', 'Open-Door-Left-0'].map(isWallPieceName)).toEqual([true, true, true])
        expect(['front 0', 'front far left 1', `left ${String(MAXIMUM_SIGHT)}`, 'ceiling', 'far left 0', `far left ${String(MAXIMUM_SIGHT)}`]
            .map(isWallPieceName)).toEqual([false, false, false, false, false, false])
        expect(['door front 0', 'open door front left 0', 'open door 1'].map(isWallPieceName)).toEqual([false, false, false])
    })

    it('go to the wall set by their file names, a piece the set does not hold yet added to it, and the game carries them', () => {
        const { project, chapters } = storyFromText(CELLAR)
        const stone = required(project.characters.find(character => character.name === 'stone'))
        const target = required(matchAssetFile('Stone-Front-Left-1.png', 'image/png', project))

        expect(target).toMatchObject({ type: 'expression', characterId: stone.id, newPiece: 'front left 1' })
        expect(matchAssetFile('stone-ceiling.png', 'image/png', project)).toBeNull()
        const withPiece = assignAsset(project, target, { id: 'asset-1', fileName: 'Stone-Front-Left-1.png', mediaType: 'image/png', byteSize: 1 })
        const pieces = required(withPiece.characters.find(character => character.id === stone.id)).expressions

        expect(pieces).toEqual([{ id: target.type === 'expression' ? target.expressionId : '', name: 'front left 1', assetId: 'asset-1' }])
        const again = matchAssetFile('stone-front-left-1.png', 'image/png', withPiece)

        expect(again).toEqual({ type: 'expression', characterId: stone.id, expressionId: required(pieces[0]).id })
        expect(assetsUsedBy(withPiece, chapters)).toContain('asset-1')
        const barrel = required(withPiece.characters.find(character => character.name === 'barrel'))

        expect(dungeonPictures(required(withPiece.dungeons?.[0]), withPiece.characters)).toEqual([
            { kind: 'piece', characterId: stone.id, expressionId: required(pieces[0]).id, wallSet: 'stone', piece: 'front left 1' },
            { kind: 'standing', characterId: barrel.id, expressionId: required(barrel.expressions[0]).id, letter: 'B' },
        ])
    })
})

describe('how far the party sees', () => {
    it('is the number written, else 3; a counter’s count kept from 0 to the farthest', () => {
        const countOf = (count: number) => () => count
        const dungeonSight = (...asked: Parameters<typeof dungeonSightReach>) => dungeonSightReach(...asked).squares

        expect(dungeonSight({}, countOf(0))).toBe(3)
        expect(dungeonSight({ sight: 2 }, countOf(0))).toBe(2)
        expect([-1, 0, 2, 9].map(count => dungeonSight({ sightFrom: 'candle' }, countOf(count)))).toEqual([0, 0, 2, MAXIMUM_SIGHT])
    })

    it('is read by the walk as it is reached, from the counter', () => {
        const runtime = new StoryRuntime(storyFromText(CELLAR))

        runtime.start(0)
        const { step } = runtime.snapshot

        expect(step.type === 'walk' ? step.sight : null).toBe(2)
    })

    it('marks as seen, for the dungeon map, only the squares within sight', () => {
        const seenWith = (candle: number) => {
            const runtime = new StoryRuntime(storyFromText(CELLAR.map(line => line.replace('Candle = 2', `Candle = ${String(candle)}`))))

            runtime.start(0)
            const { step, dungeons } = runtime.snapshot
            const party = step.type === 'walk' ? dungeons?.[step.dungeon.id] : undefined
            const columns = step.type === 'walk' ? step.dungeon.rows[0]?.length ?? 0 : 0

            // Row 2 of the map, by column: S at 2, then 3, B at 4, the way out at 5.
            return [3, 4, 5].map(column => isSquareSeen(party?.seen ?? '', columns + column - 1))
        }

        expect(seenWith(0)).toEqual([false, false, false])
        expect(seenWith(1)).toEqual([true, false, false])
        expect(seenWith(3)).toEqual([true, true, true])
        // A square dimly lit is seen once enough light reaches it.
        expect(seenWith(1.2)).toEqual([true, false, false])
        expect(seenWith(1.3)).toEqual([true, true, false])
    })
})

describe('the light past sight', () => {
    it('is taken in tenths, and makes out the square it reaches from three tenths on', () => {
        expect([0.04, 0.45, 0.96].map(fadingLight)).toEqual([0, 0.5, 1])
        // 2.30 - 2 falls just short of 0.3, and shows as three tenths all the same.
        expect([0, 0.2, 2.30 - 2, 0.9].map(fraction => squaresMadeOut({ squares: 2, fraction }))).toEqual([2, 2, 3, 3])
    })

    const reachOf = (count: number) => {
        const reach = dungeonSightReach({ sightFrom: 'candle' }, () => count)

        return [reach.squares, Number(reach.fraction.toFixed(2))]
    }

    it('takes a counter’s whole part as the squares in sight and the rest as the light on the square after them', () => {
        expect(reachOf(2.4)).toEqual([2, 0.4])
        expect(reachOf(0.75)).toEqual([0, 0.75])
        expect(reachOf(3)).toEqual([3, 0])
        // The whole part is taken down, as a whole count is: 2.99 still lights 2 squares.
        expect(reachOf(2.99)).toEqual([2, 0.99])
        expect(dungeonSightReach({ sightFrom: 'candle' }, () => 2.99).squares).toBe(2)
    })

    it('is kept from no light at all to the farthest sight, which has no square after it', () => {
        expect(reachOf(-0.5)).toEqual([0, 0])
        expect(reachOf(MAXIMUM_SIGHT + 0.6)).toEqual([MAXIMUM_SIGHT, 0])
    })

    it('has no fraction for a sight written as a number, or none written', () => {
        expect(dungeonSightReach({ sight: 2 }, () => 2.5)).toEqual({ squares: 2, fraction: 0 })
        expect(dungeonSightReach({}, () => 2.5)).toEqual({ squares: 3, fraction: 0 })
    })

    it('keeps a number written in a stored story from no light at all to the farthest sight', () => {
        expect([-2, 9].map(sight => dungeonSightReach({ sight }, () => 0))).toEqual([
            { squares: 0, fraction: 0 },
            { squares: MAXIMUM_SIGHT, fraction: 0 },
        ])
    })

    it('reaches the walk from a counter with decimals, its fraction updated as a step burns it', () => {
        const lines = CELLAR
            .map(line => line.replace('Candle = 2', 'Candle = 2.10'))
            .flatMap(line => line === '[at D: way out = Drain]' ? [line, '[every step: add Candle -0.25]'] : [line])
        const runtime = new StoryRuntime(storyFromText(lines))
        const reached = () => {
            const { step } = runtime.snapshot

            return step.type === 'walk' ? [step.sight, Number(step.sightFraction.toFixed(2))] : null
        }

        runtime.start(0)
        expect(reached()).toEqual([2, 0.1])
        expect(runtime.walk('forward')).toBe('stepped')
        expect(reached()).toEqual([1, 0.85])
    })
})

describe('a picture lying on the floor', () => {
    const withBarrel = (sentence: string) =>
        storyFromText(['[decision: Barrel = Whole | Broken]', ...CELLAR.map(line => line === '[at B: show barrel]' ? `[at B: ${sentence}]` : line)])

    it('is the same character’s picture, laid down, with or without a condition', () => {
        const sentence = 'show barrel on the floor only if Barrel is Whole'
        const story = withBarrel(sentence)
        const mark = required(story.project.dungeons?.[0]?.marks.find(candidate => candidate.letter === 'B'))

        expect(mark).toMatchObject({ showOnFloor: true, showCondition: { type: 'is' } })
        expect(story.project.characters.map(character => character.name)).toContain('barrel')
        expect(exportText(story.project, story.chapters, { declareDecisions: true, scenes: [] })).toContain(`[at B: ${sentence}]`)
        expect(checkProjectDocument(JSON.parse(JSON.stringify(story.project)), 'project')).toEqual(story.project)
    })

    it('needs Datajack 3.18, where one standing does not', () => {
        const formatOf = (sentence: string) => {
            const story = withBarrel(sentence)

            return playerFormatVersion(story.project, story.chapters)
        }

        expect(formatOf('show barrel on the floor')).toBe('3.18')
        expect(formatOf('show barrel')).toBe('3.13')
    })
})
