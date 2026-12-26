import { depthAtScale, scaleAt, SKETCH_HEIGHT, SKETCH_WIDTH } from './wallSketch'

/**
 * A picture lying on the floor of a square, `[at W: show Wax drips on the floor]`: drawn from above as the map is, north at
 * its top, it fills the square and is seen from where the party stands, flat and turned the way the party faces.
 */

/** The square a picture lies on, `depth` squares on and in `lane`, and the quarter turns to the right the party has made from north. */
export interface FloorPlace {
    depth: number
    lane: number
    quarterTurns: number
}

/** A row of the view the floor fills: the part of the picture it shows, in shares of its height, and where, in the pieces' pixels. */
export interface FloorStrip {
    from: number
    to: number
    left: number
    top: number
    width: number
    height: number
}

/**
 * The strips a square's floor is drawn in, from its far edge to its near one, each `rowHeight` high and starting on a whole
 * number of rows, so that they meet without a seam. Along a row of the view, every point of the floor is as far from the
 * party, so that a row of the picture, turned to the party's facing, is only made smaller there.
 */
export function floorStrips({ depth, lane }: FloorPlace, rowHeight: number): FloorStrip[] {
    const middle = SKETCH_HEIGHT / 2
    const rowAt = (distance: number) => Math.round(middle * (1 + scaleAt(distance)) / rowHeight)
    const farRow = rowAt(depth + 1)
    const scaleAtRow = (row: number) => row * rowHeight / middle - 1
    const shareAt = (row: number) => Math.min(1, Math.max(0, depth + 1 - depthAtScale(scaleAtRow(row))))

    return Array.from({ length: rowAt(depth) - farRow }, (_, stripIndex) => {
        const row = farRow + stripIndex
        const width = SKETCH_WIDTH * scaleAtRow(row + 0.5)

        return {
            from: shareAt(row),
            to: shareAt(row + 1),
            left: SKETCH_WIDTH / 2 + (lane - 0.5) * width,
            top: row * rowHeight,
            width,
            height: rowHeight,
        }
    })
}
