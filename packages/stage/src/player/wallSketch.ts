import type { ViewSlot } from '@cyberdeck/core'

/**
 * Where the pieces of a view stand on the stage, in a 1600 × 900 picture seen from the party's eyes: the engine's
 * own sketch of a piece, for any piece a wall set lacks, and the box a picture standing in a square fills. Authors
 * drawing a wall set draw their pieces at these places.
 */

export const SKETCH_WIDTH = 1600
export const SKETCH_HEIGHT = 900

type Point = readonly [number, number]

/** A shape of the engine's sketch: a polygon's points, what it draws, and how far it stands, which darkens it. */
export interface SketchShape {
    id: string
    points: string
    /** `side` a wall along a lane, the party's or one beside it, `front` one facing the party. */
    kind: 'side' | 'front'
    /** A door, shut in its wall or swung open, drawn in wood. */
    isDoor: boolean
    depth: number
}

/** How fast the lane narrows with each square on. */
const NARROWING = 0.85

/** How much smaller a square's far edge is drawn than its near one: 1 at the party's eyes. */
export function scaleAt(depth: number): number {
    return 1 / (1 + depth * NARROWING)
}

/** How many squares on the lane is drawn at a scale: `scaleAt` the other way round. */
export function depthAtScale(scale: number): number {
    return (1 / scale - 1) / NARROWING
}

/** The rectangle of the party's lane at a depth, its left, right, top and bottom; another lane is as wide, beside it. */
function sectionAt(depth: number, lane = 0) {
    const scale = scaleAt(depth)
    const width = SKETCH_WIDTH * scale
    const left = SKETCH_WIDTH / 2 - width / 2 + lane * width

    return { left, right: left + width, top: SKETCH_HEIGHT / 2 * (1 - scale), bottom: SKETCH_HEIGHT / 2 * (1 + scale) }
}

const pointsText = (points: readonly Point[]) => points.map(([across, down]) => `${across.toFixed(1)},${down.toFixed(1)}`).join(' ')

/** The number a share of the way from one to another. */
export const partWay = (from: number, to: number, share: number) => from + (to - from) * share

const along = (from: Point, to: Point, share: number): Point => [partWay(from[0], to[0], share), partWay(from[1], to[1], share)]

/** A door drawn inside a wall: a narrower opening standing on the wall's foot, its corners head left, head right, foot right, foot left. */
function doorInside(points: readonly Point[]): Point[] {
    const [topLeft = [0, 0], topRight = [0, 0], bottomRight = [0, 0], bottomLeft = [0, 0]] = points
    const footLeft = along(bottomLeft, bottomRight, 0.25)
    const footRight = along(bottomLeft, bottomRight, 0.75)
    const headLeft = along(along(topLeft, topRight, 0.25), footLeft, 0.25)
    const headRight = along(along(topLeft, topRight, 0.75), footRight, 0.25)

    return [headLeft, headRight, footRight, footLeft]
}

/** A wall with its doorway left open: its outline, round the doorway's sides and head from its foot on the right to its foot on the left. */
function wallAroundDoorway(outline: readonly Point[], doorway: readonly Point[]): Point[] {
    const [topLeft = [0, 0], topRight = [0, 0], bottomRight = [0, 0], bottomLeft = [0, 0]] = outline
    const [headLeft = [0, 0], headRight = [0, 0], footRight = [0, 0], footLeft = [0, 0]] = doorway

    return [topLeft, topRight, bottomRight, footRight, headRight, headLeft, footLeft, bottomLeft]
}

/** How far an opened door swings back from its doorway, in squares: about a right angle, the door being half a square wide. */
const DOOR_SWING = 0.45

/**
 * The door of a doorway facing the party, `doorway` being its corners, swung open: hinged on the doorway's left side
 * and swung away from the party into the square beyond, its free edge running toward the middle of the view, where
 * every line going straight ahead meets. A door in a wall along a lane swings out of sight, beyond the wall.
 */
function openedDoor(depth: number, doorway: readonly Point[]): Point[] {
    const [headLeft = [0, 0], , , footLeft = [0, 0]] = doorway
    const farther = scaleAt(depth + DOOR_SWING) / scaleAt(depth)
    const middle: Point = [SKETCH_WIDTH / 2, SKETCH_HEIGHT / 2]

    return [headLeft, along(middle, headLeft, farther), along(middle, footLeft, farther), footLeft]
}

/** The outline of the wall a slot holds: a rectangle facing the party, or one along a lane, its own or one beside it, seen aslant. */
function wallOutline(slot: ViewSlot): Point[] {
    if (slot.face === 'front') {
        const { left, right, top, bottom } = sectionAt(slot.depth, slot.lane)

        return [[left, top], [right, top], [right, bottom], [left, bottom]]
    }
    const alongLane = slot.lane - Math.sign(slot.lane)
    const near = sectionAt(slot.depth, alongLane)
    const far = sectionAt(slot.depth + 1, alongLane)
    const nearEdge = slot.lane < 0 ? near.left : near.right
    const farEdge = slot.lane < 0 ? far.left : far.right

    return [[nearEdge, near.top], [farEdge, far.top], [farEdge, far.bottom], [nearEdge, near.bottom]]
}

/** The engine's sketch of a slot's piece: its wall, and a door inside it for a closed door, or its doorway open and the door swung back. */
export function slotSketch(slot: ViewSlot, id: string): SketchShape[] {
    const outline = wallOutline(slot)
    const shown = { kind: slot.face, depth: slot.depth }

    if (slot.door === 'none') {
        return [{ id, points: pointsText(outline), isDoor: false, ...shown }]
    }
    const doorway = doorInside(outline)

    if (slot.door === 'closed') {
        return [{ id, points: pointsText(outline), isDoor: false, ...shown }, { id: `${id} door`, points: pointsText(doorway), isDoor: true, ...shown }]
    }
    const wall: SketchShape = { id, points: pointsText(wallAroundDoorway(outline, doorway)), isDoor: false, ...shown }

    return slot.face === 'front' ? [wall, { id: `${id} door`, points: pointsText(openedDoor(slot.depth, doorway)), isDoor: true, ...shown }] : [wall]
}

/** A box on the view, in hundredths of its width and height. */
export interface StandingBox {
    left: number
    top: number
    width: number
    height: number
}

/** The box a picture standing in a square fills: as tall and wide as the square's middle, `depth` squares on, in `lane`. */
export function standingBox(depth: number, lane: number): StandingBox {
    const { left, right, top, bottom } = sectionAt(depth + 0.5, lane)

    return {
        left: left / SKETCH_WIDTH * 100,
        top: top / SKETCH_HEIGHT * 100,
        width: (right - left) / SKETCH_WIDTH * 100,
        height: (bottom - top) / SKETCH_HEIGHT * 100,
    }
}
