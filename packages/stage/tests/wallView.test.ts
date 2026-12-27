import { describe, expect, it } from 'vitest'
import { StoryRuntime, wallPieceName, type DungeonWalkState, type StoredCondition, type StoredDungeon, type WalkFacing } from '@cyberdeck/core'
import { floorFalloff } from '../src/player/lightFall'
import { composedLayers, drawnSight, walkScene, type WalkPictures } from '../src/player/walkScene'
import { viewLayers, type ViewLayer } from '../src/player/wallView'
import { slotSketch } from '../src/player/wallSketch'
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

/** The hall's walk as the runtime reaches it, the candle burning as given, its lines as `edit` writes them again. */
function hallWalk(candle = 3, edit: (line: string) => string = line => line) {
    const story = storyFromText(HALL.map(line => edit(line.replace('Candle = 3', `Candle = ${String(candle)}`))))
    const runtime = new StoryRuntime(story)

    runtime.start(0)
    const { step, dungeons } = runtime.snapshot
    const party = step.type === 'walk' ? dungeons?.[step.dungeon.id] : undefined

    if (step.type !== 'walk' || party === undefined) {
        throw new Error('The hall starts with a walk')
    }
    const characterId = (name: string) => story.project.characters.find(character => character.name === name)?.id ?? ''

    return { dungeon: step.dungeon, party, sight: step.sight, sightFraction: step.sightFraction, characterId, runtime }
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

    it('sees only as far as the counter says: one square, and in the dark the walls within reach, dimly', () => {
        const near = hallWalk(1)

        expect(near.sight).toBe(1)
        expect(named(viewLayers(near.dungeon, near.party, near.sight), () => '')).toEqual(['left 0', 'right 0'])
        const dark = hallWalk(0)

        expect(named(viewLayers(dark.dungeon, dark.party, dark.sight), () => '')).toEqual(['left 0', 'right 0'])
        expect(walkScene(near, viewLayers(near.dungeon, near.party, near.sight), pictures(near.characterId('stone'), [], [])).darkness).toBe(0)
        expect(walkScene(dark, viewLayers(dark.dungeon, dark.party, dark.sight), pictures(dark.characterId('stone'), [], [])).darkness).toBe(1)
    })

    it('shows a picture standing only if a condition holds while it does, read each time the view is drawn', () => {
        const onlyWhole = (line: string) => line === '[at B: show barrel]'
            ? '[at B: show barrel only if Barrel is 1]'
            : line.replace('[counter: Candle', '[counter: Barrel = 1]\n[counter: Candle')
        const { dungeon, party, sight, runtime } = hallWalk(3, onlyWhole)
        const barrels = (holds: (condition: StoredCondition) => boolean) =>
            named(viewLayers(dungeon, party, sight, holds), () => 'barrel').filter(layer => layer.startsWith('barrel'))

        expect(dungeon.marks.find(mark => mark.letter === 'B')?.showCondition).toBeDefined()
        expect(barrels(condition => runtime.holds(condition))).toEqual(['barrel at 1,0'])
        expect(barrels(() => false)).toEqual([])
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

describe('doors opened and the party’s own square', () => {
    const barrelNamed = (characterId: string) => (id: string) => id === characterId ? 'barrel' : '?'

    it('shows a door the party opened as its open doorway, and what lies beyond it as far as the party sees', () => {
        const { dungeon, party, characterId } = hallWalk(4)
        const layers = named(viewLayers(dungeon, { ...party, opened: ['4,2'] }, 4), barrelNamed(characterId('barrel')))

        expect(layers).toContain('open door front 3')
        expect(layers).not.toContain('door front 3')
        expect(layers).toContain('front 4')
        expect(named(viewLayers(dungeon, party, 4), () => '')).not.toContain('front 4')
    })

    it('shows a picture standing in the party’s own square, nearest of all', () => {
        const { dungeon, party, sight, characterId } = hallWalk()
        const layers = named(viewLayers(dungeon, { ...party, square: { column: 4, row: 4 } }, sight), barrelNamed(characterId('barrel')))

        expect(layers.at(-1)).toBe('barrel at 0,0')
        expect(named(viewLayers(dungeon, { ...party, square: { column: 4, row: 4 } }, 0), barrelNamed(characterId('barrel')))).not.toContain('barrel at 0,0')
    })

    it('shows the doorway the party stands in when it faces the way through, and not when it faces the rock beside', () => {
        const { dungeon, party, sight } = hallWalk()
        const inDoorway = { ...party, square: { column: 4, row: 2 }, opened: ['4,2'] }

        expect(named(viewLayers(dungeon, { ...inDoorway, facing: 'south' }, sight), () => '').at(-1)).toBe('open door front 0')
        expect(named(viewLayers(dungeon, { ...inDoorway, facing: 'east' }, sight), () => '')).not.toContain('open door front 0')
    })

    it('sketches an open doorway in a wall facing the party with its door swung back, and one along the lane without', () => {
        const [front, swung] = slotSketch({ face: 'front', depth: 1, lane: 0, door: 'open' }, 'open door front 1')
        const side = slotSketch({ face: 'side', depth: 0, lane: -1, door: 'open' }, 'open door left 0')

        expect(front?.points.split(' ')).toHaveLength(8)
        expect(swung).toMatchObject({ id: 'open door front 1 door', isDoor: true })
        expect(side.map(shape => [shape.id, shape.points.split(' ').length])).toEqual([['open door left 0', 8]])
    })

    it('leaves the author’s drawn view for the composed one once the party has opened a door it shows', () => {
        const { dungeon, party, sight, characterId } = hallWalk()
        const drawn: StoredDungeon = { ...dungeon, views: [{ square: '4,5', facing: 'north', backgroundId: 'hall-view' }] }
        const sceneOf = (state: DungeonWalkState) =>
            walkScene(
                { dungeon: drawn, party: state, sight, sightFraction: 0 },
                viewLayers(drawn, state, sight),
                pictures(characterId('stone'), [], ['hall-view']),
            )

        expect(sceneOf(party).pictureUrl).toBe('view:hall-view')
        expect(sceneOf({ ...party, opened: ['4,2'] }).pictureUrl).toBeNull()
    })
})

describe('the pieces drawn', () => {
    const { dungeon, party, sight, characterId } = hallWalk()
    const wallSetId = characterId('stone')

    it('takes a piece from the wall set, a right one mirrored from the left, and sketches what the set lacks', () => {
        const files = pictures(wallSetId, ['left 0', 'front far left 3', 'door front 3'])
        const layers = composedLayers(dungeon, party.facing, viewLayers(dungeon, party, sight), files)

        expect(layers.map(layer => layer.kind === 'piece' ? `${layer.url}${layer.isMirrored ? ' mirrored' : ''}`
            : layer.kind === 'sketch' ? `sketch ${layer.shapes.map(shape => shape.id).join(', ')}`
                : layer.kind === 'standing' ? `${layer.name} ${String(layer.url)}` : layer.kind)).toEqual([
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

    it('lays a picture on the floor turned as the party faces, and names one without a file as it does one standing', () => {
        const lying = hallWalk(3, line => line.replace('show barrel', 'show barrel on the floor'))
        const layersFacing = (facing: WalkFacing, files: WalkPictures) => {
            const seen = viewLayers(lying.dungeon, { ...lying.party, square: { column: 4, row: 4 }, facing }, sight)

            return composedLayers(lying.dungeon, facing, seen, files).filter(layer => layer.kind === 'floor' || layer.kind === 'standing')
        }
        const withFile: WalkPictures = { ...pictures(wallSetId, []), picture: (_characterId, name) => name === 'normal' ? 'barrel.svg' : null }

        expect(layersFacing('north', withFile)).toMatchObject([{ kind: 'floor', url: 'barrel.svg', place: { depth: 0, lane: 0, quarterTurns: 0 } }])
        expect(layersFacing('west', withFile)).toMatchObject([{ kind: 'floor', place: { quarterTurns: 3 } }])
        expect(layersFacing('north', pictures(wallSetId, []))).toMatchObject([{ kind: 'standing', url: null, name: 'barrel' }])
    })

    it('sketches every piece of a dungeon without a wall set, each door inside its wall', () => {
        const withoutSet: StoredDungeon = { ...dungeon }

        delete withoutSet.wallSetId
        const [sketch] = composedLayers(withoutSet, party.facing, viewLayers(withoutSet, party, sight), pictures(wallSetId, ['left 0']))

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
            walkScene({ dungeon: drawn, party: state, sight, sightFraction: 0 }, viewLayers(drawn, state, sight), pictures(wallSetId, ['backdrop'], files))

        expect(atStart(party, ['hall-view'])).toMatchObject({ pictureUrl: 'view:hall-view', backdropUrl: null, layers: [] })
        expect(atStart(party, [])).toMatchObject({ pictureUrl: null, backdropUrl: 'file:backdrop' })
        expect(atStart(party, []).layers.length).toBeGreaterThan(0)
    })
})

describe('the light past sight', () => {
    /** The hall's view with the candle at `candle`, each drawn layer as its id and the light on it. */
    const litWith = (candle: number) => {
        const walking = hallWalk(candle)
        const scene = walkScene(walking, viewLayers(walking.dungeon, walking.party, drawnSight(walking)), pictures(walking.characterId('stone'), []))

        return { scene, lights: scene.layers.map(layer => `${layer.id} ${String(layer.light)}`) }
    }

    it('draws the square after those in sight as dim as the light reaching it, the squares in sight fully lit', () => {
        const { scene, lights } = litWith(1.4)

        expect(lights).toEqual(['far left 1 0.4', 'standing 1 0 0.4', 'left 0 1'])
        expect(scene.darkness).toBe(0)
    })

    it('draws nothing past sight with no light past it, as a written sight does', () => {
        expect(litWith(1).lights).toEqual(['left 0 1'])
    })

    it('falls off along the lane’s walls in a dungeon seen by a counter’s count, and goes on to the horizon with a written sight', () => {
        const { scene } = litWith(1.4)

        expect(scene.lightFall?.find(({ lane }) => lane === 0)?.fall).toEqual([{ square: 0, near: 1, far: 0.4 }, { square: 1, near: 0.4, far: 0 }])
        expect(scene.layers.map(layer => 'falloff' in layer)).toEqual([true, false, true])
        const written = hallWalk(3, line => line.replace('{Candle}', '2'))

        expect(walkScene(written, viewLayers(written.dungeon, written.party, 2), pictures('', [])).lightFall).toBeNull()
    })

    it('falls off over a picture lying on the floor as over the floor under it', () => {
        const walking = hallWalk(1.4, line => line.replace('show barrel', 'show barrel on the floor'))
        const files: WalkPictures = { ...pictures('', []), picture: (_, name) => name === 'normal' ? 'barrel.svg' : null }
        const scene = walkScene(walking, viewLayers(walking.dungeon, walking.party, drawnSight(walking)), files)
        const barrel = scene.layers.find(layer => layer.kind === 'floor')

        expect(barrel?.falloff).toEqual(floorFalloff([{ square: 0, near: 1, far: 0.4 }, { square: 1, near: 0.4, far: 0 }]))
    })

    it('takes the light in tenths: a change too small to see keeps the view as it is, the next tenth draws it anew', () => {
        expect(litWith(1.41).scene.key).toBe(litWith(1.4).scene.key)
        expect(litWith(1.46).scene.key).not.toBe(litWith(1.4).scene.key)
        expect(drawnSight({ sight: 1, sightFraction: 0.04 })).toBe(1)
    })

    it('lifts the dark around the party by the light reaching its own square at a sight of 0', () => {
        expect(litWith(0).scene.darkness).toBe(1)
        expect(litWith(0.3).scene.darkness).toBeCloseTo(0.7)
    })
})
