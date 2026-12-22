/** Which way an arrow key moves the keyboard over what a choice offers: its option buttons, a grid's tiles, cards. */
export type Direction = 'left' | 'right' | 'up' | 'down'

/** The arrow keys, by `KeyboardEvent.code`, and the way each moves. */
export const ARROW_DIRECTIONS: Readonly<Partial<Record<string, Direction>>> = { ArrowLeft: 'left', ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down' }

/** Where something stands on the screen: any unit, as long as every box compared is in the same one. */
export interface Box {
    left: number
    top: number
    width: number
    height: number
}

/** Where each of `count` items stands in a grid of `columns` to a row, in cells of it: one unit wide and high. */
export function gridBoxes(count: number, columns: number): Box[] {
    return Array.from({ length: count }, (_item, itemIndex) => ({
        left: itemIndex % columns,
        top: Math.floor(itemIndex / columns),
        width: 1,
        height: 1,
    }))
}

/** A box seen along a direction: its extent along the way the arrow goes, and across it. */
interface Extents {
    alongStart: number
    alongEnd: number
    acrossStart: number
    acrossEnd: number
}

/** Off-line distance weighs twice the distance ahead, so that the arrows keep to a row or a column before leaving it. */
const ACROSS_WEIGHT = 2

function extentsOf(box: Box, direction: Direction): Extents {
    const isHorizontal = direction === 'left' || direction === 'right'

    return isHorizontal
        ? { alongStart: box.left, alongEnd: box.left + box.width, acrossStart: box.top, acrossEnd: box.top + box.height }
        : { alongStart: box.top, alongEnd: box.top + box.height, acrossStart: box.left, acrossEnd: box.left + box.width }
}

const alongCentre = (extents: Extents) => (extents.alongStart + extents.alongEnd) / 2
const acrossCentre = (extents: Extents) => (extents.acrossStart + extents.acrossEnd) / 2

/** How far apart two boxes stand across the direction: 0 for boxes sharing part of a row (or of a column). */
function acrossGap(first: Extents, second: Extents): number {
    return Math.max(0, Math.max(first.acrossStart, second.acrossStart) - Math.min(first.acrossEnd, second.acrossEnd))
}

/** Whether two boxes share part of a row (going left or right) or of a column (going up or down). */
function sharesLine(first: Extents, second: Extents): boolean {
    return Math.min(first.acrossEnd, second.acrossEnd) > Math.max(first.acrossStart, second.acrossStart)
}

interface Candidate {
    index: number
    extents: Extents
    /** How far its centre lies the way the arrow goes, negative behind. */
    ahead: number
}

/** The candidate scoring lowest, by its first score, then its second among equals, then the earliest. */
function lowest(candidates: readonly Candidate[], scores: (candidate: Candidate) => readonly [number, number]): Candidate | undefined {
    const isLower = (candidate: Candidate, best: Candidate) => {
        const [first, second] = scores(candidate)
        const [bestFirst, bestSecond] = scores(best)

        return first < bestFirst || (first === bestFirst && second < bestSecond)
    }

    return candidates.reduce<Candidate | undefined>((best, candidate) => best === undefined || isLower(candidate, best) ? candidate : best, undefined)
}

/**
 * The index of the box an arrow reaches from the box at `fromIndex`, the way the boxes stand: the nearest one lying
 * that way in the same row (going left or right) or column (going up or down); past the end of the row or column,
 * around to its other end; with the box alone in its row or column, the nearest lying that way beyond it, off-line
 * distance counting double. With none at all, the arrow stays put. A null box, not drawn, is never reached.
 */
export function boxToward(boxes: readonly (Box | null)[], fromIndex: number, direction: Direction): number {
    const fromBox = boxes[fromIndex]

    if (fromBox == null) {
        return fromIndex
    }
    const from = extentsOf(fromBox, direction)
    const sign = direction === 'right' || direction === 'down' ? 1 : -1
    const others = boxes.flatMap((box, index): Candidate[] => {
        if (box === null || index === fromIndex) {
            return []
        }
        const extents = extentsOf(box, direction)

        return [{ index, extents, ahead: sign * (alongCentre(extents) - alongCentre(from)) }]
    })
    const inLine = others.filter(candidate => sharesLine(candidate.extents, from))
    // Beyond the box left, its centre past its edge: a button centred under a wider one lies neither left nor right of it.
    const ahead = others.filter(candidate => sign * alongCentre(candidate.extents) > sign * (sign > 0 ? from.alongEnd : from.alongStart))
    const gapTo = (candidate: Candidate) => sign > 0 ? candidate.extents.alongStart - from.alongEnd : from.alongStart - candidate.extents.alongEnd
    // Among boxes as near, the one most in line with the box left: going down from a button under a row, the middle one.
    const nearness = (candidate: Candidate) => [
        Math.max(0, gapTo(candidate)) + ACROSS_WEIGHT * acrossGap(candidate.extents, from),
        Math.abs(acrossCentre(candidate.extents) - acrossCentre(from)),
    ] as const
    const reached = lowest(inLine.filter(candidate => ahead.includes(candidate)), nearness)
        ?? lowest(inLine, candidate => [candidate.ahead, 0])
        ?? lowest(ahead, nearness)

    return reached?.index ?? fromIndex
}
