import { describe, expect, it } from 'vitest'
import { StoryRuntime, wallPieceName, type DungeonWalkState, type StoredDungeon } from '@cyberdeck/core'
import { composedLayers, walkScene, type WalkPictures } from '../src/player/walkScene'
import { viewLayers, type ViewLayer } from '../src/player/wallView'
import { storyFromText } from './storyFromText'

/**
 * A hall walled in stone, entered from S facing north: a barrel B one square on, a room two squares on, and a
 * door three squares on, at the edge of the candle's light.
 *
 *   column 1 2 3 4 5 6 7
 *   row 2  # # # + # # #
 *   row 3  # . . . . . #
 *   row 4  # # . B . # #
 *   row 5  # # # S # # #
 */
const HALL = [
    '[counter: Candle = 3]',
    '[dungeon: Hall, walls of stone, seeing {Candle} squares]',
    '# # # # # # #',
    '# # # + # # #',
    '# . . . . . #',
    '# # . B . # #',
    '# # # S # # #',
    '# # # # # # #',
    '[end]',
    '[at B: show barrel]',
    '# In',
    '[walk: Hall from S facing north]',
]

/** The hall's walk as the runtime reaches it, the candle burning as given. */
function hallWalk(candle = 3) {
    const story = storyFromText(HALL.map(line => line.replace('Candle = 3', `Candle = ${String(candle)}`)))
    const runtime = new StoryRuntime(story)

    runtime.start(0)
    const { step, dungeons } = runtime.snapshot
    const party = step.type === 'walk' ? dungeons?.[step.dungeon.id] : undefined

    if (step.type !== 'walk' || party === undefined) {
        throw new Error('The hall starts with a walk')
    }
    const characterId = (name: string) => story.project.characters.find(character => character.name === name)?.id ?? ''

    return { dungeon: step.dungeon, party, sight: step.sight, characterId }
}

/** Each layer as the piece it shows, or `barrel at 1,0` for a picture standing `depth,lane`. */
const named = (layers: readonly ViewLayer[], characterName: (id: string) => string) => layers.map(layer =>
    layer.type === 'piece' ? wallPieceName(layer.slot) : `${characterName(layer.characterId)} at ${String(layer.depth)},${String(layer.lane)}`)

/** A wall set holding only some pieces, its files named after them; the barrel without a file. */
function pictures(wallSetId: string, pieces: readonly string[], drawnViews: readonly string[] = []): WalkPictures {
    return {
        background: backgroundId => drawnViews.includes(backgroundId) ? `view:${backgroundId}` : null,
        picture: (characterId, name) => characterId === wallSetId && pieces.includes(name) ? `file:${name}` : null,
        characterName: () => 'barrel',
    }
}

describe('the layers of a composed view', () => {
    it('puts each wall at its slot, the farthest first, the outer lanes before the party’s, a picture standing in its square', () => {
        const { dungeon, party, sight, characterId } = hallWalk()

        expect(sight).toBe(3)
        expect(named(viewLayers(dungeon, party, sight), id => id === characterId('barrel') ? 'barrel' : '?')).toEqual([
            'front far left 3',
            'front far right 3',
            'front left 3',
            'front right 3',
            'door front 3',
            'far left 1',
            'far right 1',
            'barrel at 1,0',
            'left 0',
            'right 0',
        ])
    })

    it('sees only as far as the counter says: one square, then nothing in the dark', () => {
        const near = hallWalk(1)

        expect(near.sight).toBe(1)
        expect(named(viewLayers(near.dungeon, near.party, near.sight), () => '')).toEqual(['left 0', 'right 0'])
        const dark = hallWalk(0)

        expect(viewLayers(dark.dungeon, dark.party, dark.sight)).toEqual([])
    })

    it('stops the party’s lane at the first wall, which hides what lies behind it', () => {
        const { dungeon, party, sight } = hallWalk()
        const layers = viewLayers(dungeon, { ...party, square: { column: 3, row: 4 }, facing: 'west' }, sight)

        const pieces = layers.flatMap(layer => layer.type === 'piece' ? [layer.slot] : [])

        expect(pieces.filter(slot => slot.lane === 0).map(slot => slot.depth)).toEqual([1])
        expect(pieces.filter(slot => slot.face === 'side' && Math.abs(slot.lane) === 1).map(slot => slot.depth)).toEqual([0])
        expect(layers.every(layer => layer.type !== 'object')).toBe(true)
    })
})

describe('the pieces drawn', () => {
    const { dungeon, party, sight, characterId } = hallWalk()
    const wallSetId = characterId('stone')

    it('takes a piece from the wall set, a right one mirrored from the left, and sketches what the set lacks', () => {
        const layers = composedLayers(dungeon, viewLayers(dungeon, party, sight), pictures(wallSetId, ['left 0', 'front far left 3', 'door front 3']))

        expect(layers.map(layer => layer.kind === 'piece' ? `${layer.url}${layer.isMirrored ? ' mirrored' : ''}`
            : layer.kind === 'sketch' ? `sketch ${layer.shapes.map(shape => shape.id).join(', ')}` : `${layer.name} ${String(layer.url)}`)).toEqual([
            'file:front far left 3',
            'file:front far left 3 mirrored',
            'sketch front left 3, front right 3',
            'file:door front 3',
            'sketch far left 1, far right 1',
            'barrel null',
            'file:left 0',
            'file:left 0 mirrored',
        ])
    })

    it('sketches every piece of a dungeon without a wall set, each door inside its wall', () => {
        const withoutSet: StoredDungeon = { ...dungeon }

        delete withoutSet.wallSetId
        const [sketch] = composedLayers(withoutSet, viewLayers(withoutSet, party, sight), pictures(wallSetId, ['left 0']))

        expect(sketch?.kind === 'sketch' ? sketch.shapes.map(shape => shape.id) : []).toEqual([
            'front far left 3',
            'front far right 3',
            'front left 3',
            'front right 3',
            'door front 3',
            'door front 3 door',
            'far left 1',
            'far right 1',
        ])
    })

    it('shows the author’s drawn view in place of the composed one, and the composed one while the drawn view has no file', () => {
        const drawn: StoredDungeon = { ...dungeon, views: [{ square: '4,5', facing: 'north', backgroundId: 'hall-view' }] }
        const atStart = (state: DungeonWalkState, files: readonly string[]) =>
            walkScene({ dungeon: drawn, party: state, sight }, viewLayers(drawn, state, sight), pictures(wallSetId, ['backdrop'], files))

        expect(atStart(party, ['hall-view'])).toMatchObject({ pictureUrl: 'view:hall-view', backdropUrl: null, layers: [] })
        expect(atStart(party, [])).toMatchObject({ pictureUrl: null, backdropUrl: 'file:backdrop' })
        expect(atStart(party, []).layers.length).toBeGreaterThan(0)
    })
})
