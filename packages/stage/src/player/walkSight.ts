import {
    dungeonSquare,
    marksByLetter,
    squarePlaceText,
    squareToward,
    turnedFacing,
    type DungeonWalkState,
    type SquarePlace,
    type StoredDungeon,
} from '@cyberdeck/core'

/** How far the party sees, its own square not counted. */
export const SIGHT_SQUARES = 3

/** What stands beside or ahead of a square, as the party sees it: rock, a closed door, or a way on (an open door is one). */
export type SightKind = 'wall' | 'door' | 'open'

/** A square the party sees along the corridor ahead, and what stands on its left and right. */
export interface SightSquare {
    /** 0 for the party's own square. */
    distance: number
    left: SightKind
    right: SightKind
}

/**
 * What the party sees from where it stands, facing the way it faces: the open squares ahead, up to
 * `SIGHT_SQUARES` beyond its own, and what ends the corridor: a wall or a door, or `open` where the sight runs out.
 */
export interface WalkSight {
    squares: SightSquare[]
    end: { distance: number; kind: SightKind }
}

/** What the party sees, from the dungeon's map and what it has opened. */
export function walkSight(dungeon: StoredDungeon, party: Pick<DungeonWalkState, 'square' | 'facing' | 'opened'>): WalkSight {
    const marks = marksByLetter(dungeon)
    const opened = new Set(party.opened ?? [])
    const kindAt = (place: SquarePlace): SightKind => {
        const kind = dungeonSquare(dungeon, place, marks).kind

        return kind === 'rock' ? 'wall' : kind === 'door' && !opened.has(squarePlaceText(place)) ? 'door' : 'open'
    }
    const leftFacing = turnedFacing(party.facing, false)
    const rightFacing = turnedFacing(party.facing, true)
    const squares: SightSquare[] = []

    for (let distance = 0; distance <= SIGHT_SQUARES; distance++) {
        const ahead = squareToward(party.square, party.facing, distance)

        if (distance > 0 && kindAt(ahead) !== 'open') {
            return { squares, end: { distance, kind: kindAt(ahead) } }
        }
        squares.push({ distance, left: kindAt(squareToward(ahead, leftFacing)), right: kindAt(squareToward(ahead, rightFacing)) })
    }
    return { squares, end: { distance: SIGHT_SQUARES + 1, kind: 'open' } }
}

/** A shape of the engine's sketch of a view: a polygon's points in a 1600 × 900 picture, and what it draws. */
export interface SketchShape {
    id: string
    points: string
    /** `side` a wall along the corridor, `front` one facing the party, `far` the wall seen through an opening; with a door when `isDoor`. */
    kind: 'side' | 'front' | 'far'
    isDoor: boolean
}

export const SKETCH_WIDTH = 1600
export const SKETCH_HEIGHT = 900

/** How much smaller each square's far edge is drawn than its near one: 1 at the party's eyes. */
function scaleAt(depth: number): number {
    return 1 / (1 + depth * 0.85)
}

/** The rectangle of the corridor's cross-section at a depth: its left, right, top and bottom. */
function sectionAt(depth: number) {
    const scale = scaleAt(depth)
    const halfWidth = SKETCH_WIDTH / 2 * scale
    const halfHeight = SKETCH_HEIGHT / 2 * scale

    return {
        left: SKETCH_WIDTH / 2 - halfWidth,
        right: SKETCH_WIDTH / 2 + halfWidth,
        top: SKETCH_HEIGHT / 2 - halfHeight,
        bottom: SKETCH_HEIGHT / 2 + halfHeight,
    }
}

const pointsText = (points: readonly (readonly [number, number])[]) => points.map(([across, down]) => `${across.toFixed(1)},${down.toFixed(1)}`).join(' ')

/** A door drawn inside a wall: a narrower opening standing on the wall's foot. */
function doorInside(points: readonly (readonly [number, number])[]): (readonly [number, number])[] {
    const [topLeft = [0, 0], topRight = [0, 0], bottomRight = [0, 0], bottomLeft = [0, 0]] = points
    const along = (from: readonly [number, number], to: readonly [number, number], share: number): readonly [number, number] =>
        [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]
    const footLeft = along(bottomLeft, bottomRight, 0.25)
    const footRight = along(bottomLeft, bottomRight, 0.75)
    const headLeft = along(along(topLeft, topRight, 0.25), footLeft, 0.25)
    const headRight = along(along(topLeft, topRight, 0.75), footRight, 0.25)

    return [headLeft, headRight, footRight, footLeft]
}

/** The shapes of a side of a square: the wall along it, or through an opening, the wall facing the party beyond. */
function sideShapes(square: SightSquare, side: 'left' | 'right'): SketchShape[] {
    const near = sectionAt(square.distance)
    const far = sectionAt(square.distance + 1)
    const kind = square[side]
    const id = `${side}-${String(square.distance)}`

    if (kind === 'open') {
        const farWidth = far.right - far.left
        const edge = side === 'left' ? far.left : far.right
        const outer = side === 'left' ? Math.max(near.left, edge - farWidth) : Math.min(near.right, edge + farWidth)

        return [{ id, kind: 'far', isDoor: false, points: pointsText([[outer, far.top], [edge, far.top], [edge, far.bottom], [outer, far.bottom]]) }]
    }
    const nearEdge = side === 'left' ? near.left : near.right
    const farEdge = side === 'left' ? far.left : far.right
    const wall = [[nearEdge, near.top], [farEdge, far.top], [farEdge, far.bottom], [nearEdge, near.bottom]] as const
    const shapes: SketchShape[] = [{ id, kind: 'side', isDoor: false, points: pointsText(wall) }]

    return kind === 'door' ? [...shapes, { id: `${id}-door`, kind: 'side', isDoor: true, points: pointsText(doorInside(wall)) }] : shapes
}

/**
 * The engine's sketch of a view, for a square and facing the author drew no picture for: the walls along the
 * corridor square by square, the farthest first, and the wall or door that ends it.
 */
export function sketchShapes(sight: WalkSight): SketchShape[] {
    const { end } = sight
    const front = sectionAt(end.distance)
    const frontWall = [[front.left, front.top], [front.right, front.top], [front.right, front.bottom], [front.left, front.bottom]] as const
    const ending: SketchShape[] = end.kind === 'open' ? [] : [{ id: 'front', kind: 'front', isDoor: false, points: pointsText(frontWall) }]
    const door: SketchShape[] = end.kind === 'door' ? [{ id: 'front-door', kind: 'front', isDoor: true, points: pointsText(doorInside(frontWall)) }] : []

    return [...ending, ...door, ...[...sight.squares].reverse().flatMap(square => [...sideShapes(square, 'left'), ...sideShapes(square, 'right')])]
}
