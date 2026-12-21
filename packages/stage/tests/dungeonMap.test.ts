import { afterEach, describe, expect, it } from 'vitest'
import { effectScope, shallowRef, type EffectScope } from 'vue'
import { mapSquares, StoryRuntime, type DungeonWalkState, type StoredDungeon } from '@cyberdeck/core'
import { listText } from '../src/i18n/listText'
import { messagesIn } from '../src/i18n/messages'
import { dungeonMapDrawing } from '../src/player/dungeonMapDrawing'
import { useDungeonMap } from '../src/player/useDungeonMap'
import { storyFromText } from './storyFromText'

/**
 * A cellar walked from S facing east: a corridor to a door with a lock, a way down to the drain D.
 *
 *   column 1 2 3 4 5 6
 *   row 2  # S . . L #
 *   row 3  # # . # . #
 *   row 4  # # D # . #
 */
const CELLAR = [
    '[dungeon: Cellar, map bottom right, named The cider cellar]',
    '# # # # # #',
    '# S . . L #',
    '# # . # . #',
    '# # D # . #',
    '# # # # # #',
    '[end]',
    '[at L: door, locked until Key is Found]',
    '[at D: way out = Drain, shown on the map]',
    '[decision: Key = Lost | Found]',
    '# Down',
    '[walk: Cellar from S facing east]',
    'Out by the drain.',
]

const scopes: EffectScope[] = []

afterEach(() => {
    scopes.splice(0).forEach(scope => scope.stop())
})

/** Where the runtime's walk stands, as the map reads it. */
function walkingOf(runtime: StoryRuntime): { dungeon: StoredDungeon; party: DungeonWalkState } | null {
    const { step, dungeons } = runtime.snapshot
    const party = step.type === 'walk' ? dungeons?.[step.dungeon.id] : undefined

    return step.type === 'walk' && party !== undefined ? { dungeon: step.dungeon, party } : null
}

function mapOfTheCellar(locale: 'en' | 'fr' = 'en') {
    const story = storyFromText(CELLAR)
    const runtime = new StoryRuntime(story)
    const walking = shallowRef<ReturnType<typeof walkingOf>>(null)
    const scope = effectScope()

    scopes.push(scope)
    runtime.start(0)
    walking.value = walkingOf(runtime)
    const map = scope.run(() => useDungeonMap({
        walking: () => walking.value,
        project: () => story.project,
        messages: () => messagesIn(locale).player,
        list: items => listText(items, locale),
    }))

    if (map === undefined) {
        throw new Error('The effect scope ran nothing')
    }
    const walk = (command: Parameters<StoryRuntime['walk']>[0]) => {
        runtime.walk(command)
        walking.value = walkingOf(runtime)
    }

    return { runtime, map, walk }
}

describe('the dungeon map', () => {
    it('names the dungeon it shows, in the words the story names it', () => {
        expect(mapOfTheCellar().map.placeName.value).toBe('The cider cellar')
    })

    it('draws the squares seen, the door with its lock, and the party’s arrow on its square', () => {
        const { map } = mapOfTheCellar()
        const drawing = map.full.value

        expect(drawing).toMatchObject({ columns: 6, rows: 5, party: { x: 1, y: 1, facing: 'east' } })
        expect(drawing?.tiles.find(tile => tile.key === '5,2')).toMatchObject({ square: 'doorLocked', isUpright: true })
        expect(drawing?.tiles.find(tile => tile.key === '2,2')).toMatchObject({ x: 1, y: 1, square: 'floor', isUpright: false })
        expect(drawing?.tiles.some(tile => tile.key === '3,4')).toBe(false)
    })

    it('shows the letter of a mark shown on the map once its square is seen', () => {
        const { map, walk } = mapOfTheCellar()
        const letterAt = (key: string) => map.full.value?.tiles.find(tile => tile.key === key)?.letter

        expect(letterAt('3,4')).toBeUndefined()
        walk('forward')
        walk('turnRight')
        expect(letterAt('3,4')).toBe('D')
        expect(map.corner.value?.drawing.tiles.find(tile => tile.key === '3,4')?.letter).toBe('D')
    })

    it('says the way the party faces and the ways on, without the square\'s column and row', () => {
        const { map, walk } = mapOfTheCellar()

        expect(map.summary.value).toBe('You are facing east. A way on: east.')
        walk('forward')
        walk('turnRight')
        expect(map.summary.value).toBe('You are facing south. Ways on: east, south and west.')
        walk('turnLeft')
        walk('forward')
        expect(map.summary.value).toBe('You are facing east. Ways on: a door to the east and west.')
    })

    it('says it in French too, a door among the ways', () => {
        const { map, walk } = mapOfTheCellar('fr')

        walk('forward')
        walk('forward')
        expect(map.summary.value).toBe('Vous êtes face à l’est. Des passages\u00a0: une porte à l’est et à l’ouest.')
    })

    it('shows the corner map the dungeon asks for, a few squares around the party', () => {
        const { map } = mapOfTheCellar()

        expect(map.corner.value?.place).toBe('bottom right')
        expect(map.corner.value?.drawing).toMatchObject({ columns: 6, rows: 5 })
    })

    it('centres a dungeon larger than the window on the party, stopping at the map’s edges', () => {
        const row = (squares: string) => `#${squares}#`
        const dungeon: StoredDungeon = {
            id: 'long',
            name: 'Long',
            decisionId: 'long',
            rows: [row('#'.repeat(30)), row('.'.repeat(30)), row('#'.repeat(30))],
            marks: [],
        }
        const party = (column: number): DungeonWalkState => ({ square: { column, row: 2 }, facing: 'east', seen: '' })
        const window = { columns: 7, rows: 5 }

        expect(dungeonMapDrawing(dungeon, party(16), mapSquares(dungeon, party(16)), window)).toMatchObject({ columns: 7, rows: 3, party: { x: 3, y: 1 } })
        expect(dungeonMapDrawing(dungeon, party(2), mapSquares(dungeon, party(2)), window).party).toMatchObject({ x: 1, y: 1 })
        expect(dungeonMapDrawing(dungeon, party(31), mapSquares(dungeon, party(31)), window).party).toMatchObject({ x: 5, y: 1 })
        expect(dungeonMapDrawing(dungeon, party(16), mapSquares(dungeon, party(16)), window).tiles).toEqual([])
    })
})
