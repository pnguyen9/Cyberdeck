/**
 * The pieces the story's map is laid out with: boxes and lines, and blocks of them placed one under the other
 * or side by side, each at its own origin until placed.
 */

export type GraphBoxKind =
    'chapter' | 'scene' | 'pages' | 'choice' | 'fork' | 'branch' | 'loop' | 'ending' | 'play' | 'break' | 'join' | 'walk' | 'wayOut'

export interface GraphBox {
    id: string
    kind: GraphBoxKind
    x: number
    y: number
    width: number
    height: number
    label: string
    lines: string[]
    /** What a click opens: the document, and the node in it (null for the document itself). */
    documentId: string
    nodeId: string | null
    /** For a fork's branch: the block and the branch, which may be moved. */
    conditionId?: string
    branchId?: string
    /** For a branch: whether it is the block's [else], which stays last. */
    isElse?: boolean
}

export interface GraphEdge {
    /** Points of a line drawn through them, in order. */
    points: { x: number; y: number }[]
    kind: 'flow' | 'back' | 'play'
}

export const BOX_WIDTH = 240
export const LINE_HEIGHT = 18
export const GAP = 26
export const COLUMN_GAP = 34
export const PADDING = 16
/** A part of the map laid out at its own origin: where flows come in at its top and leave at its bottom. */
export interface Block {
    width: number
    height: number
    boxes: GraphBox[]
    edges: GraphEdge[]
    /** The x of the flow in and out, relative to the block. */
    centre: number
    /** Whether every way through ends inside: nothing goes on under it. */
    stops: boolean
    /** Plays inside, for the lines to their scenes. */
    plays: { boxId: string; sceneId: string }[]
}

export function shifted(block: Block, dx: number, dy: number): Block {
    return {
        ...block,
        boxes: block.boxes.map(box => ({ ...box, x: box.x + dx, y: box.y + dy })),
        edges: block.edges.map(edge => ({ ...edge, points: edge.points.map(point => ({ x: point.x + dx, y: point.y + dy })) })),
    }
}

export function single(box: Omit<GraphBox, 'x' | 'y' | 'width' | 'height'> & { height?: number }, stops = false): Block {
    const height = box.height ?? PADDING + LINE_HEIGHT * (1 + box.lines.length)

    return {
        width: BOX_WIDTH,
        height,
        boxes: [{ ...box, x: 0, y: 0, width: BOX_WIDTH, height }],
        edges: [],
        centre: BOX_WIDTH / 2,
        stops,
        plays: [],
    }
}

/** Blocks one under the other, centred, the flow drawn from each to the next unless one stops it. */
export function stack(blocks: readonly Block[]): Block {
    const width = Math.max(BOX_WIDTH, ...blocks.map(block => block.width))
    const centre = width / 2
    const result: Block = { width, height: 0, boxes: [], edges: [], centre, stops: false, plays: [] }
    let previousBottom: number | null = null

    for (const block of blocks) {
        const placed = shifted(block, centre - block.centre, result.height)

        if (previousBottom !== null && !result.stops) {
            result.edges.push({ kind: 'flow', points: [{ x: centre, y: previousBottom }, { x: centre, y: result.height }] })
        }
        result.boxes.push(...placed.boxes)
        result.edges.push(...placed.edges)
        result.plays.push(...placed.plays)
        result.height += block.height
        previousBottom = result.height
        result.height += GAP
        result.stops ||= block.stops
    }
    result.height = Math.max(0, result.height - GAP)
    return result
}

export const shortText = (text: string, length = 34) => text.length > length ? `${text.slice(0, length - 1)}…` : text

/**
 * A head forking into lanes side by side, joining again under them: a block's branches, a walk's ways out.
 * `isAlwaysTaken` says one lane is always taken; otherwise a way round the lanes, on their right, passes them by.
 */
export function forked(head: Block, lanes: readonly Block[], isAlwaysTaken: boolean): Block {
    const lanesWidth =
        lanes.reduce((total, lane) => total + lane.width, 0) + COLUMN_GAP * Math.max(0, lanes.length - 1) + (isAlwaysTaken ? 0 : COLUMN_GAP)
    const width = Math.max(BOX_WIDTH, lanesWidth)
    const centre = width / 2
    const lanesTop = head.height + GAP
    const lanesHeight = Math.max(0, ...lanes.map(lane => lane.height))
    const joinY = lanesTop + lanesHeight + GAP
    const result: Block = { width, height: joinY, boxes: [], edges: [], centre, stops: false, plays: [] }
    const placedHead = shifted(head, centre - head.centre, 0)

    result.boxes.push(...placedHead.boxes)
    let laneLeft = (width - lanesWidth) / 2

    for (const lane of lanes) {
        const placed = shifted(lane, laneLeft, lanesTop)
        const laneCentre = laneLeft + lane.centre

        result.boxes.push(...placed.boxes)
        result.edges.push(...placed.edges)
        result.plays.push(...placed.plays)
        result.edges.push({
            kind: 'flow',
            points: [
                { x: centre, y: head.height },
                { x: centre, y: head.height + GAP / 2 },
                { x: laneCentre, y: head.height + GAP / 2 },
                { x: laneCentre, y: lanesTop },
            ],
        })

        if (!lane.stops) {
            result.edges.push({
                kind: 'flow',
                points: [
                    { x: laneCentre, y: lanesTop + lane.height },
                    { x: laneCentre, y: joinY - GAP / 2 },
                    { x: centre, y: joinY - GAP / 2 },
                    { x: centre, y: joinY },
                ],
            })
        }
        laneLeft += lane.width + COLUMN_GAP
    }

    // With no lane always taken, the story may pass the lanes by: a way round them, on their right.
    if (!isAlwaysTaken) {
        const bypass = laneLeft - COLUMN_GAP / 2

        result.edges.push({
            kind: 'flow',
            points: [
                { x: centre, y: head.height },
                { x: centre, y: head.height + GAP / 2 },
                { x: bypass, y: head.height + GAP / 2 },
                { x: bypass, y: joinY - GAP / 2 },
                { x: centre, y: joinY - GAP / 2 },
                { x: centre, y: joinY },
            ],
        })
    }
    result.stops = isAlwaysTaken && lanes.every(lane => lane.stops)
    return result
}
