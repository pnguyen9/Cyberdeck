import type { GaugePlace } from '@cyberdeck/core'
import type { GaugeStackSizes } from './gaugeLayout'
import { CORNER_MAP_WINDOW } from './dungeonMapDrawing'

/**
 * Where a walk's or a street's framed view stands, and the columns beside it: the party's cards, the gauges and the
 * corner map. The view keeps the stage's 16:9 inside its border, so that the stage's characters and foes, drawn inside
 * it, keep their places; it takes what the columns and the row of menu buttons leave, and never stands over a gauge or
 * the map. Above the cards, a band as high on both sides holds what stands in the top corners: the gauges, and the
 * corner map, whose room is kept while it is not shown (during a scene the walk plays, along a street), so that the
 * cards of both columns start at the same height and stay there.
 */

/** The frame's top edge, from the stage's: the band above the columns starts there too. */
const VIEW_TOP = 32

/** How wide the frame's border is drawn, around the window the view shows through. */
export const VIEW_BORDER = 10

/** Between a column and the stage's side. */
export const SIDE_MARGIN = 24
/** A column's width: a party card, the gauges and the corner map standing in it. */
const COLUMN_WIDTH = 280
/** Between a column and the frame, between the band and the cards, and between the frame and the menu's row under it. */
const GAP = 16

/**
 * The room the movement buttons take in the stage's lower right corner, beside the message box and the menu's row:
 * their cross, three buttons of 72 pixels and the gaps between them, and its margins.
 */
export const PAD_ROOM = 24 + 3 * 72 + 2 * 8 + 16

/** A rectangle of the interface's stage, from its top left corner. */
export interface ViewWindow {
    left: number
    top: number
    width: number
    height: number
}

/** The framed view's window, inside its border, and the columns beside it. */
export interface FramedLayout {
    window: ViewWindow
    columnWidth: number
    /** Where the band above the columns starts, which the gauges and the corner map in the top corners stand in. */
    bandTop: number
    /** Where the cards of both columns start, under the band. */
    cardsTop: number
    /** The corner map's width, fitted to the column and to its room in the band. */
    mapWidth: number
}

/** The corner map shown, by its corner and its squares across and down. */
export interface CornerMapShape {
    place: GaugePlace
    columns: number
    rows: number
}

export interface FramedLayoutInput {
    stage: { width: number; height: number }
    /** The menu's top edge over the stage's bottom. */
    quickMenuTop: number
    gauges: GaugeStackSizes
    /** The corners the story's dungeons show their corner maps in, whose room the band keeps whether a map shows or not. */
    mapCorners: readonly GaugePlace[]
    /** The corner map shown, null while none is. */
    cornerMap: CornerMapShape | null
}

const TOP_CORNERS = ['top left', 'top right'] as const

/** The room a corner map takes in the band: the column's width, and the height the largest corner map has at that width. */
const MAP_ROOM = { width: COLUMN_WIDTH, height: COLUMN_WIDTH * CORNER_MAP_WINDOW.rows / CORNER_MAP_WINDOW.columns }

/** How high the band above the columns is: what the higher of the top corners holds, its gauges or a corner map's room. 0 for nothing. */
function bandHeight(input: FramedLayoutInput): number {
    return Math.max(0, ...TOP_CORNERS.map(place => Math.max(
        input.gauges[place]?.height ?? 0,
        input.mapCorners.includes(place) ? MAP_ROOM.height : 0,
    )))
}

/** The corner map's width: the column's, or less for a map taller than its room. */
function mapWidth(map: CornerMapShape | null): number {
    return map === null ? MAP_ROOM.width : Math.min(MAP_ROOM.width, MAP_ROOM.height * map.columns / Math.max(1, map.rows))
}

/** The framed view's window, as large as the columns and the menu leave it at 16:9, centred, and the columns beside it. */
export function framedLayout(input: FramedLayoutInput): FramedLayout {
    const { width, height } = input.stage
    const roomAcross = width - 2 * (SIDE_MARGIN + COLUMN_WIDTH + GAP + VIEW_BORDER)
    const roomDown = height - VIEW_TOP - input.quickMenuTop - GAP - 2 * VIEW_BORDER
    const windowWidth = Math.max(0, Math.min(roomAcross, roomDown * 16 / 9))
    const band = bandHeight(input)

    return {
        window: { left: (width - windowWidth) / 2, top: VIEW_TOP + VIEW_BORDER, width: windowWidth, height: windowWidth * 9 / 16 },
        columnWidth: COLUMN_WIDTH,
        bandTop: VIEW_TOP,
        cardsTop: band === 0 ? VIEW_TOP : VIEW_TOP + band + GAP,
        mapWidth: mapWidth(input.cornerMap),
    }
}
