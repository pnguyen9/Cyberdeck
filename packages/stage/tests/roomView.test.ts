import { describe, expect, it } from 'vitest'
import { StoryRuntime, wallPieceName, type DungeonWalkState } from '@cyberdeck/core'
import { slotSketch, type SketchShape } from '../src/player/wallSketch'
import { viewLayers } from '../src/player/wallView'
import { storyFromText } from './storyFromText'

/**
 * A corridor running north from S, a side corridor leaving it to the west two squares on, and beside it a 3 × 3
 * room, its centre C, entered from the south.
 *
 *   column 1 2 3 4 5 6 7 8 9
 *   row 2  # # # . # . . . #
 *   row 3  . . . . # . C . #
 *   row 4  # # # . # . . . #
 *   row 5  # # # S # # . # #
 */
const PLAN = [
    '[dungeon: Plan, walls of stone]',
    '# # # # # # # # #',
    '# # # . # . . . #',
    '. . . . # . C . #',
    '# # # . # . . . #',
    '# # # S # # . # #',
    '# # # # # # # # #',
    '[end]',
    '# In',
    '[walk: Plan from S facing north]',
]

/** The plan's dungeon and the party's place at the start. */
function planWalk() {
    const runtime = new StoryRuntime(storyFromText(PLAN))

    runtime.start(0)
    const { step, dungeons } = runtime.snapshot
    const party = step.type === 'walk' ? dungeons?.[step.dungeon.id] : undefined

    if (step.type !== 'walk' || party === undefined) {
        throw new Error('The plan starts with a walk')
    }
    return { dungeon: step.dungeon, party, sight: step.sight }
}

const { dungeon, party, sight } = planWalk()

/** The pieces seen from a square, facing a way, by name, the first drawn first. */
function piecesSeen(column: number, row: number, facing: DungeonWalkState['facing']): string[] {
    return viewLayers(dungeon, { ...party, square: { column, row }, facing }, sight).flatMap(layer => layer.type === 'piece' ? [wallPieceName(layer.slot)] : [])
}

describe('a corridor', () => {
    it('shows its own walls beside the party’s lane only, a side corridor open, a room beyond a wall unseen', () => {
        expect(piecesSeen(4, 5, 'north')).toEqual([
            'front far left 3', 'front left 3', 'front right 3', 'right 2', 'front right 2', 'left 1', 'right 1',
            'front left 1', 'front right 1', 'left 0', 'right 0',
        ])
        expect(piecesSeen(4, 3, 'west')).toEqual([
            'front far left 3', 'front far right 3', 'front left 3', 'front right 3', 'left 2', 'right 2',
            'front far left 2', 'front far right 2', 'front left 2', 'front right 2', 'left 1', 'right 1',
            'front left 1', 'front right 1',
        ])
        expect(piecesSeen(4, 3, 'east')).toEqual([
            'front far left 3', 'front far left 2', 'front far right 2', 'front left 1', 'front right 1', 'front 1',
        ])
    })
})

describe('a 3 × 3 room', () => {
    it('shows from its centre the side walls one lane further out, the wall ahead and those facing the party beside it', () => {
        expect(piecesSeen(7, 3, 'north')).toEqual([
            'front far left 3', 'front far right 3', 'front left 3', 'front right 3', 'front far left 2',
            'front far right 2', 'front left 2', 'front right 2', 'front 2', 'far left 1', 'far right 1',
        ])
        expect(piecesSeen(7, 3, 'east')).toEqual([
            'front far left 3', 'front far right 3', 'front left 3', 'front right 3', 'front far left 2',
            'front far right 2', 'front left 2', 'front right 2', 'front 2', 'far left 1', 'far right 1',
        ])
        expect(piecesSeen(7, 3, 'south')).toEqual([
            'front far left 3', 'front far right 3', 'front left 3', 'front right 3', 'front 3', 'left 2', 'right 2',
            'front far left 2', 'front far right 2', 'front left 2', 'front right 2', 'far left 1', 'far right 1',
        ])
        expect(piecesSeen(7, 3, 'west')).toEqual([
            'front far right 3', 'front far left 2', 'front far right 2', 'front left 2', 'front right 2', 'front 2',
            'far left 1', 'far right 1',
        ])
    })

    it('shows from its edge the side walls across the room, the gap of its way in left open', () => {
        expect(piecesSeen(6, 3, 'north')).toEqual([
            'front far left 3', 'front far right 3', 'front left 3', 'front right 3', 'front far left 2',
            'front far right 2', 'front left 2', 'front right 2', 'front 2', 'left 1', 'front left 1', 'left 0',
        ])
        expect(piecesSeen(6, 3, 'east')).toEqual([
            'front far left 3', 'front far right 3', 'front left 3', 'front right 3', 'front 3', 'far left 2',
            'far right 2', 'front far left 2', 'front far right 2', 'far left 1',
        ])
        expect(piecesSeen(6, 3, 'south')).toEqual([
            'front far left 3', 'front far right 3', 'front left 3', 'front right 3', 'far left 2',
            'front far left 2', 'front right 2', 'front 2', 'right 1', 'front right 1', 'right 0',
        ])
        expect(piecesSeen(6, 3, 'west')).toEqual([
            'front far left 3', 'front far right 3', 'front left 3', 'front right 3', 'front far right 2',
            'front left 1', 'front right 1', 'front 1',
        ])
    })
})

describe('the sketch of a side wall one lane further out', () => {
    it('runs from the right edge of the wall facing the party at its near edge to that of the next one on', () => {
        const [nearFront] = slotSketch({ face: 'front', depth: 2, lane: -2, isDoor: false }, 'front far left 2')
        const [farFront] = slotSketch({ face: 'front', depth: 3, lane: -2, isDoor: false }, 'front far left 3')
        const [side] = slotSketch({ face: 'side', depth: 2, lane: -2, isDoor: false }, 'far left 2')
        const rightEdge = (shape: SketchShape | undefined) => shape?.points.split(' ')[1]?.split(',')[0]
        const sideEdges = side?.points.split(' ').map(point => point.split(',')[0])

        expect(sideEdges).toEqual([rightEdge(nearFront), rightEdge(farFront), rightEdge(farFront), rightEdge(nearFront)])
    })
})
