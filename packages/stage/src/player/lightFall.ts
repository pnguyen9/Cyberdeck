import { VIEW_LANES } from '@cyberdeck/core'
import { SKETCH_HEIGHT, SKETCH_WIDTH, scaleAt } from './wallSketch'

/**
 * How the light of a dungeon seen by a counter's count, such as a candle's, falls off over the last squares it reaches:
 * along the floor, the ceiling and the walls beside the lane, down to black.
 */

/** The light at the near and the far edge of a square, from 0 for black to 1. */
export interface SquareFall {
    square: number
    near: number
    far: number
}

/** The squares the light falls off over, the nearest first, one after the other: all is lit before them, black after. */
export type LightFall = readonly SquareFall[]

/** How the light falls off along one lane of the view, the party's own being 0, negative to its left. */
export interface LaneFall {
    lane: number
    fall: LightFall
    /** Whether the floor of each square of the fall is seen along the lane, no wall hiding it. */
    seen: readonly boolean[]
}

/** What a lane shows of the floor of a square: going on to the next, ending at the foot of a wall or a shut door, or hidden. */
export type SquareFloor = 'goesOn' | 'endsAtWall' | 'hidden'

/** A shade over a picture, the same on both sides of the view's middle, by how far from it along one axis. */
export interface Falloff {
    axis: 'across' | 'down'
    /** How far from the middle, in the pieces' own pixels, the edge of the party's own square stands. */
    reach: number
    /** The light at each distance from the middle, a share of `reach`, from the middle out. */
    stops: readonly { at: number; light: number }[]
}

/** Whether two shades are alike. */
export function isSameFalloff(first: Falloff, second: Falloff): boolean {
    return first.axis === second.axis && first.reach === second.reach
        && first.stops.every(({ at, light }, stop) => second.stops[stop]?.at === at && second.stops[stop].light === light)
}

/**
 * A shade over the floor and the ceiling: over every lane, or those between a left and a right edge, in lanes from the
 * middle. The shades of one view add up.
 */
export interface FloorShade {
    falloff: Falloff
    between?: { left: number; right: number }
}

/** How many straight stretches the curve of the light over one square is drawn in. */
const STRETCHES = 8

/** How far past the middle the outermost lanes go on, in lanes: past the sides of the view at any depth drawn. */
const OUTERMOST_EDGE = 20

/** How much of a lane the light passes over from its own fall to that of the lane beside it, and in how many strips. */
const BLEND_WIDTH = 0.4
const BLEND_STRIPS = 8

/**
 * The light falling off along a lane for a party seeing `sight` whole squares, `light` reaching the one after. The light
 * does not fall off over a square that `endsAtWall`: the wall it shows stands lit at the end of a lit floor. At a sight
 * of 0, the dark around the party (`WalkScene.darkness`) takes over from the fall as the light goes.
 */
export function lightFall(sight: number, light: number, endsAtWall: (square: number) => boolean): LightFall {
    if (sight === 0) {
        return [{ square: 0, near: 1, far: endsAtWall(0) ? 1 : 1 - light }]
    }
    return [
        { square: sight - 1, near: 1, far: endsAtWall(sight - 1) ? 1 : light },
        { square: sight, near: light, far: endsAtWall(sight) ? light : 0 },
    ]
}

/**
 * The light falling off along every lane of the view, the leftmost first, `floorAt` telling what each shows. Where a
 * lane beside the party's is hidden it takes the fall of the party's lane, so that a corridor is shaded all at once.
 */
export function laneFalls(sight: number, light: number, floorAt: (square: number, lane: number) => SquareFloor): LaneFall[] {
    return VIEW_LANES.map(lane => {
        const fall = lightFall(sight, light, square => floorAt(square, floorAt(square, lane) === 'hidden' ? 0 : lane) === 'endsAtWall')

        return { lane, fall, seen: fall.map(({ square }) => floorAt(square, lane) !== 'hidden') }
    })
}

/** The fall along the lane a wall along the lanes is seen from: walls stand in lanes 1 and -1 beside the party's, 2 and -2 beside those. */
export function fallBesideWall(falls: readonly LaneFall[], wallLane: number): LightFall {
    return falls.find(({ lane }) => lane === wallLane - Math.sign(wallLane))?.fall ?? []
}

/** The light from a square's near edge, at a share of 0, to its far one, at 1: level at both, so that squares join smoothly. */
function lightWithin({ near, far }: SquareFall, share: number): number {
    return near + (far - near) * share * share * (3 - 2 * share)
}

/** The stops over a square, from its far edge to its near one. */
function squareStops(fall: SquareFall): Falloff['stops'] {
    return Array.from({ length: STRETCHES + 1 }, (_, stretch) => {
        const share = 1 - stretch / STRETCHES

        return { at: scaleAt(fall.square + share), light: lightWithin(fall, share) }
    })
}

/** Where the light ends, on the floor: the far edge of the last square it falls off over. */
const endOf = (fall: LightFall) => scaleAt(Math.max(...fall.map(({ square }) => square)) + 1)

/** The shade over the floor and the ceiling, black from the end of the last square to the horizon. */
function floorFalloff(fall: LightFall): Falloff {
    return {
        axis: 'down',
        reach: SKETCH_HEIGHT / 2,
        stops: [{ at: 0, light: 0 }, { at: endOf(fall), light: 0 }, ...[...fall].reverse().flatMap(squareStops)],
    }
}

/** Whether the light falls off alike along two lanes. */
const isSameFall = (first: LightFall, second: LightFall) => first.every(({ far }, index) => second[index]?.far === far)

/** Lanes side by side the light falls off alike along, between two edges in lanes from the middle. */
interface LaneRun {
    left: number
    right: number
    fall: LightFall
    /** The squares seen along its first lane and its last. */
    seenLeft: readonly boolean[]
    seenRight: readonly boolean[]
}

/** A strip of the view the light falls off alike along, between two edges in lanes from the middle. */
type Strip = Pick<LaneRun, 'left' | 'right' | 'fall'>

const between = (from: number, to: number, share: number) => from + (to - from) * share

/** The light at a share of the way from one lane's fall to another's. */
const mixedFall = (from: LightFall, to: LightFall, share: number): LightFall => from.map((fall, index) => ({
    square: fall.square,
    near: between(fall.near, to[index]?.near ?? fall.near, share),
    far: between(fall.far, to[index]?.far ?? fall.far, share),
}))

/**
 * Where the light starts passing from a run's fall to the next one's, null where a wall between them hides the seam. It
 * passes within the lane a wall stands across, which hides the floor past the square where the two part.
 */
function blendStart(run: LaneRun, next: LaneRun): number | null {
    const parting = run.fall.findIndex(({ far }, index) => next.fall[index]?.far !== far)

    if (run.seenRight[parting] !== true || next.seenLeft[parting] !== true) {
        return null
    }
    return (run.fall[parting]?.far ?? 0) > (next.fall[parting]?.far ?? 0) ? next.left - BLEND_WIDTH : next.left
}

/** The strips the light passes over from one run's fall to the next one's. */
function blendStrips(run: LaneRun, next: LaneRun): Strip[] {
    const start = blendStart(run, next)

    return start === null
        ? []
        : Array.from({ length: BLEND_STRIPS }, (_, strip) => ({
            left: start + BLEND_WIDTH * strip / BLEND_STRIPS,
            right: start + BLEND_WIDTH * (strip + 1) / BLEND_STRIPS,
            fall: mixedFall(run.fall, next.fall, (strip + 0.5) / BLEND_STRIPS),
        }))
}

/** The runs of lanes, each cut short by the strips blending it into the runs beside it. */
function blendedRuns(runs: readonly LaneRun[]): Strip[] {
    const blends = runs.slice(1).map((next, index) => blendStrips(runs[index] ?? next, next))

    return runs.flatMap(({ left, right, fall }, index) => {
        const after = blends[index] ?? []

        return [{ left: blends[index - 1]?.at(-1)?.right ?? left, right: after[0]?.left ?? right, fall }, ...after]
    })
}

/**
 * The shades over the floor and the ceiling of every lane: one for all when the light falls off alike along them, else
 * one for each run of lanes alike, and strips blending each run into the next, over the black past the light: the lanes
 * meet in the middle of the view, too narrow there for shades of their own to cover it.
 */
export function floorShades(falls: readonly LaneFall[]): FloorShade[] {
    const runs: LaneRun[] = []

    for (const { lane, fall, seen } of falls) {
        const last = runs.at(-1)

        if (last !== undefined && isSameFall(last.fall, fall)) {
            last.right = lane + 0.5
            last.seenRight = seen
        } else {
            runs.push({ left: lane - 0.5, right: lane + 0.5, fall, seenLeft: seen, seenRight: seen })
        }
    }
    const [first] = runs

    if (first === undefined || runs.length === 1) {
        return runs.map(({ fall }) => ({ falloff: floorFalloff(fall) }))
    }
    const end = endOf(first.fall)
    const pastLight: Falloff = {
        axis: 'down',
        reach: SKETCH_HEIGHT / 2,
        stops: [{ at: 0, light: 0 }, { at: end, light: 0 }, { at: end, light: 1 }, { at: 1, light: 1 }],
    }
    const blended = blendedRuns(runs)

    return [{ falloff: pastLight }, ...blended.map(({ left, right, fall }, index) => ({
        falloff: floorFalloff(fall),
        between: { left: index === 0 ? -OUTERMOST_EDGE : left, right: index === blended.length - 1 ? OUTERMOST_EDGE : right },
    }))]
}

/** The shade over the walls along a square, on both sides: those of the party's lane, or of the lanes beside it (`lane` 2 or -2). */
export function sideFalloff(fall: SquareFall, lane: number): Falloff {
    return { axis: 'across', reach: SKETCH_WIDTH * (Math.abs(lane) - 0.5), stops: squareStops(fall) }
}
