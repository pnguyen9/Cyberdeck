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

/** A shade over a picture, the same on both sides of the view's middle, by how far from it along one axis. */
export interface Falloff {
    axis: 'across' | 'down'
    /** How far from the middle, in the pieces' own pixels, the edge of the party's own square stands. */
    reach: number
    /** The light at each distance from the middle, a share of `reach`, from the middle out. */
    stops: readonly { at: number; light: number }[]
}

/** How many straight stretches the curve of the light over one square is drawn in. */
const STRETCHES = 8

/**
 * The light falling off for a party seeing `sight` whole squares, `light` reaching the one after. `wallAt` is how many
 * squares on a wall or a shut door stands across the party's lane, null past the light: the light does not fall off
 * towards one it shows, which stands lit at the end of a lit floor. At a sight of 0, the dark around the party
 * (`WalkScene.darkness`) takes over from the fall as the light goes.
 */
export function lightFall(sight: number, light: number, wallAt: number | null): LightFall {
    const isWallWithin = (squares: number) => wallAt !== null && wallAt <= squares

    if (sight === 0) {
        return [{ square: 0, near: 1, far: isWallWithin(1) ? 1 : 1 - light }]
    }
    return [
        { square: sight - 1, near: 1, far: isWallWithin(sight) ? 1 : light },
        { square: sight, near: light, far: isWallWithin(sight + 1) ? light : 0 },
    ]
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

/** The shade over the floor and the ceiling, black from the end of the last square to the horizon. */
export function floorFalloff(fall: LightFall): Falloff {
    const farthest = Math.max(...fall.map(({ square }) => square)) + 1

    return {
        axis: 'down',
        reach: SKETCH_HEIGHT / 2,
        stops: [{ at: 0, light: 0 }, { at: scaleAt(farthest), light: 0 }, ...[...fall].reverse().flatMap(squareStops)],
    }
}

/** The shade over the walls along a square, on both sides: those of the party's lane, or of the lanes beside it (`lane` 2 or -2). */
export function sideFalloff(fall: SquareFall, lane: number): Falloff {
    return { axis: 'across', reach: SKETCH_WIDTH * (Math.abs(lane) - 0.5), stops: squareStops(fall) }
}
