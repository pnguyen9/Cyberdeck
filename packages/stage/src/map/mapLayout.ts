import type { MapNode, ProgressMap } from '@cyberdeck/core'

export const CARD_WIDTH = 260
const COLUMN_GAP = 160
/** The gap between rows, at least: it grows when more lines run under a row than it holds. */
const ROW_GAP = 40
/** The straight run a line takes from its point before turning, carrying the option it follows. */
const LABEL_RUN = 100
/** A line going under a point turns down and back up within this much of the gap between columns. */
const TURN = 40
/** Lines running under the same row, apart from one another, and away from the cards above and below. */
const LANE_SPACING = 8
const LANE_MARGIN = 12

/** From the top of a card to its first option: the curves leave from the middle of each option's row. */
export const HEADER_HEIGHT = 64
export const CARD_PADDING_TOP = 10
const OPTION_HEIGHT = 26
const FOOTER_HEIGHT = 48
const END_HEIGHT = 56
const PADDING = 24
/** From one column's left edge to the next one's. */
const COLUMN_PITCH = CARD_WIDTH + COLUMN_GAP
/** What a page turn keeps in view of the page before, at least. */
const PAGE_OVERLAP = 64

/** Across the columns, or down the rows. */
export type MapAxis = 'across' | 'down'
/** Forward (right or down), or backward (left or up). */
export type PageDirection = 1 | -1
/** The sides of the map's view, in the order its page strips and arrow keys are listed. */
export const MAP_SIDES = ['left', 'right', 'up', 'down'] as const
/** A side of the map's view: where a page turns towards, and where an arrow key leads. */
export type MapSide = (typeof MAP_SIDES)[number]

/** A position on the map, from its top left corner, in pixels. */
export interface MapPoint {
    x: number
    y: number
}

/** A scrolled view's position over the map, from its top left corner. */
export interface ScrollPosition {
    left: number
    top: number
}

/** What a scrolled view shows of the map: where it stands, and its size. */
export interface MapViewRect extends ScrollPosition {
    width: number
    height: number
}

/**
 * A line from an option taken to where it led.
 * - `key`: unique on the map, from the point, the option and where it led.
 * - `from`: the point's key; `option`: the option's, as `<point key>/<option id>`.
 * - `path`: the SVG path drawn.
 * - `isUnder`: the line runs under a point in its way.
 * - `label`: the option it follows, written over its straight run, where its point branches.
 */
export interface MapCurve {
    key: string
    from: string
    option: string
    path: string
    isUnder: boolean
    label: { text: string; x: number; y: number } | null
}

export interface MapLayout {
    positions: ReadonlyMap<string, MapPoint>
    curves: readonly MapCurve[]
    /** A row's cards and the gap below them. */
    rowHeight: number
    /** A row's cards, without the gap below them. */
    cardsHeight: number
    /** Where End scrolls the view down to: the last column's first card, below the map's padding. */
    lastColumnScrollTop: number
    width: number
    height: number
}

/** A card's height: its header, its options and its footer, or an end's. */
export function cardHeight(node: MapNode): number {
    return node.type === 'end' ? END_HEIGHT : HEADER_HEIGHT + node.options.length * OPTION_HEIGHT + FOOTER_HEIGHT
}

const columnX = (column: number) => PADDING + column * COLUMN_PITCH
const pointText = (pointX: number, pointY: number) => `${String(pointX)} ${String(pointY)}`

/**
 * The map laid out: where each card stands, and the lines from each option taken to where it led.
 * Where a point branches, each line starts with a straight run, with its option written over it.
 * A line with a point in its way steps down between the rows, runs under the point in a lane of its
 * own, and comes back up. The gap between two rows grows to hold all the lanes under the upper one.
 */
export function layOutMap(map: ProgressMap): MapLayout {
    const nodes = new Map(map.nodes.map(node => [node.key, node]))
    const lanesUnder = new Map<number, number>()
    const lines = map.edges.flatMap(edge => {
        const from = nodes.get(edge.from)
        const to = nodes.get(edge.to)

        if (from?.type !== 'point' || to === undefined) {
            return []
        }
        const startX = columnX(from.column) + CARD_WIDTH
        const runX = startX + (edge.label === null ? 0 : LABEL_RUN)
        const endX = columnX(to.column)
        const under = endX > runX + 2 * TURN ? edge.under : null
        const lane = under === null ? 0 : lanesUnder.get(under) ?? 0

        if (under !== null) {
            lanesUnder.set(under, lane + 1)
        }
        return [{ edge, from, to, startX, runX, endX, under, lane }]
    })
    const rowGap = Math.max(ROW_GAP, Math.max(0, ...lanesUnder.values()) * LANE_SPACING + 2 * LANE_MARGIN)
    const rowHeight = Math.max(END_HEIGHT, ...map.nodes.map(cardHeight)) + rowGap
    const rowY = (row: number) => PADDING + row * rowHeight
    const curves = lines.map(({ edge, from, to, startX, runX, endX, under, lane }): MapCurve => {
        const optionIndex = from.options.findIndex(option => option.optionId === edge.optionId)
        const startY = rowY(from.row) + HEADER_HEIGHT + optionIndex * OPTION_HEIGHT + OPTION_HEIGHT / 2
        const endY = rowY(to.row) + (to.type === 'end' ? END_HEIGHT / 2 : HEADER_HEIGHT / 2)
        let path: string

        if (under !== null) {
            // The lanes under a row, centred in the gap below it.
            const laneY = rowY(under + 1) - rowGap / 2 + (lane - ((lanesUnder.get(under) ?? 1) - 1) / 2) * LANE_SPACING

            path = [
                `M ${pointText(startX, startY)} H ${String(runX)}`,
                `C ${pointText(runX + TURN / 2, startY)}, ${pointText(runX + TURN / 2, laneY)}, ${pointText(runX + TURN, laneY)}`,
                `H ${String(endX - TURN)}`,
                `C ${pointText(endX - TURN / 2, laneY)}, ${pointText(endX - TURN / 2, endY)}, ${pointText(endX, endY)}`,
            ].join(' ')
        } else {
            const bend = Math.max(40, (endX - runX) / 2)
            const curve = `C ${pointText(runX + bend, startY)}, ${pointText(endX - bend, endY)}, ${pointText(endX, endY)}`

            path = `M ${pointText(startX, startY)} H ${String(runX)} ${curve}`
        }
        return {
            key: `${edge.from}/${edge.optionId}/${edge.to}`,
            from: edge.from,
            option: `${edge.from}/${edge.optionId}`,
            path,
            isUnder: under !== null,
            label: edge.label === null ? null : { text: edge.label, x: startX + 6, y: startY - 5 },
        }
    })
    const lastColumnTop = Math.min(...map.nodes.filter(node => node.column === map.columnCount - 1).map(node => rowY(node.row)))

    return {
        positions: new Map(map.nodes.map(node => [node.key, { x: columnX(node.column), y: rowY(node.row) }])),
        curves,
        rowHeight,
        cardsHeight: rowHeight - rowGap,
        lastColumnScrollTop: lastColumnTop - PADDING,
        width: PADDING * 2 + map.columnCount * COLUMN_PITCH - COLUMN_GAP,
        // The gap below the last row included, for the lines that run under it.
        height: PADDING * 2 + map.rowCount * rowHeight,
    }
}

/**
 * Where a page turn scrolls to, across the columns or down the rows. Columns and rows stand at
 * `PADDING + index * pitch`, each `size` long.
 *
 * Forward, the last column wholly in view becomes the first, so that the reader sees again where
 * each line leads. Backward, the first column wholly in view becomes the last. Rows work the same.
 * A page always moves on by one column at least.
 *
 * Like Page Down, a page moves on by at most the view less a strip of what it showed. So where
 * columns are longer than the view, or further apart, a page never lands past everything the reader saw.
 */
export function pageTurned(scrolled: number, viewSize: number, pitch: number, size: number, direction: PageDirection): number {
    const furthest = Math.max(1, viewSize - PAGE_OVERLAP)
    const firstWhole = Math.max(0, Math.ceil((scrolled - PADDING - 1) / pitch))

    if (direction === 1) {
        const lastWhole = Math.floor((scrolled + viewSize - PADDING - size + 1) / pitch)

        return Math.min(Math.max(lastWhole, firstWhole + 1) * pitch, scrolled + furthest)
    }
    // The page starts at the first column that leaves the last one wholly in view.
    const fitting = Math.max(0, Math.floor((viewSize - size - PADDING) / pitch))

    return Math.max(Math.max(0, Math.min(firstWhole - fitting, firstWhole - 1)) * pitch, scrolled - furthest)
}

/** Where a page turn takes a view of the map, before the map's edges hold it back. */
export function turnedPage(layout: MapLayout, view: MapViewRect, axis: MapAxis, direction: PageDirection): ScrollPosition {
    return axis === 'across'
        ? { left: pageTurned(view.left, view.width, COLUMN_PITCH, CARD_WIDTH, direction), top: view.top }
        : { left: view.left, top: pageTurned(view.top, view.height, layout.rowHeight, layout.cardsHeight, direction) }
}

/** The candidate at the least distance, the first of those at the same. */
export function nearest<Candidate>(candidates: readonly Candidate[], distance: (candidate: Candidate) => number): Candidate | undefined {
    let best: Candidate | undefined
    let bestDistance = Infinity

    for (const candidate of candidates) {
        const candidateDistance = distance(candidate)

        if (best === undefined || candidateDistance < bestDistance) {
            best = candidate
            bestDistance = candidateDistance
        }
    }
    return best
}

/** A card's place in reading order: column after column (across), or row after row (down). */
function placeOrder(map: ProgressMap, node: MapNode, axis: MapAxis = 'across'): number {
    return axis === 'across' ? node.column * map.rowCount + node.row : node.row * map.columnCount + node.column
}

/**
 * The card an arrow leads to from another. Left and right lead to the column before or after, to
 * the card closest in height. Of two cards as close, they lead to the higher one. Up and down lead
 * to the next card in the same column. Past the edge of the map, there is none.
 */
export function cardTowards(map: ProgressMap, node: MapNode, arrow: MapSide): MapNode | undefined {
    if (arrow === 'up' || arrow === 'down') {
        const step = arrow === 'down' ? 1 : -1

        return nearest(
            map.nodes.filter(other => other.column === node.column && (other.row - node.row) * step > 0),
            other => Math.abs(other.row - node.row),
        )
    }
    const step = arrow === 'right' ? 1 : -1
    const ahead = map.nodes.filter(other => (other.column - node.column) * step > 0)
    const column = nearest(ahead, other => Math.abs(other.column - node.column))?.column

    return nearest(
        ahead.filter(other => other.column === column),
        other => 2 * Math.abs(other.row - node.row) + (other.row > node.row ? 1 : 0),
    )
}

/** The first card in reading order, where Home leads. */
export function firstCard(map: ProgressMap): MapNode | undefined {
    return nearest(map.nodes, node => placeOrder(map, node))
}

/** The first card of the last column, where End leads. */
export function lastColumnCard(map: ProgressMap): MapNode | undefined {
    return nearest(map.nodes.filter(node => node.column === map.columnCount - 1), node => node.row)
}

/**
 * The first card wholly in a view, in the column or row the view starts with, where the focus follows
 * a page turn.
 */
export function firstWholeCard(map: ProgressMap, layout: MapLayout, view: MapViewRect, axis: MapAxis): MapNode | undefined {
    const whole = map.nodes.filter(node => {
        const position = layout.positions.get(node.key)

        return (
            position !== undefined
            && position.x >= view.left
            && position.x + CARD_WIDTH <= view.left + view.width
            && position.y >= view.top
            && position.y + cardHeight(node) <= view.top + view.height
        )
    })

    return nearest(whole, node => placeOrder(map, node, axis))
}

/** The card holding the map's one Tab stop: the one `chosen` (last focused), else the one reached last, else the first. */
export function tabStopCard(map: ProgressMap, chosen: string | null): string | null {
    if (chosen !== null && map.nodes.some(node => node.key === chosen)) {
        return chosen
    }
    const byPlace = [...map.nodes].sort((first, second) => placeOrder(map, first) - placeOrder(map, second))

    return nearest(byPlace, node => node.type === 'point' ? -Date.parse(node.point.reachedAt) : Infinity)?.key ?? null
}
