import type { GaugePlace } from '@cyberdeck/core'
import { GAUGE_INSET, type GaugeStackSizes } from './gaugeLayout'

/**
 * Where a walk's or a street's framed view stands, and the columns beside it: the party's cards, the gauges and the
 * corner map. The view keeps the stage's 16:9 inside its border, so that the stage's
 * characters and foes, drawn inside it, keep their places; it takes what the columns and the row of menu buttons
 * leave, and never stands over a gauge or the map.
 */

/** The frame's top edge, from the stage's. */
const VIEW_TOP = 32

/** How wide the frame's border is drawn, around the window the view shows through. */
export const VIEW_BORDER = 10

/** Between a column and the stage's side. */
const SIDE_MARGIN = 24
/** The least width of a column: a party card. */
const COLUMN_WIDTH = 320
/** Between a column and the frame, and between the frame and the menu's row under it. */
const GAP = 16
/** The corner map's width, and the room its padding and border take inside it. */
const MAP_WIDTH = 280
const MAP_INSIDE = 18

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

/** The framed view's window, inside its border, and the columns beside it: their width, and where their cards start. */
export interface FramedLayout {
    window: ViewWindow
    columnWidth: number
    columnTop: { left: number; right: number }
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
    cornerMap: CornerMapShape | null
}

/** How far down from the stage's top edge what stands in a top corner reaches: its gauges, or the corner map. 0 for nothing. */
function topCornerReach(input: FramedLayoutInput, place: 'top left' | 'top right'): number {
    const gauges = input.gauges[place]
    const map = input.cornerMap?.place === place ? input.cornerMap : null
    const gaugesReach = gauges === undefined ? 0 : GAUGE_INSET.top + gauges.height
    const mapReach = map === null ? 0 : SIDE_MARGIN + MAP_INSIDE + (MAP_WIDTH - MAP_INSIDE) * map.rows / Math.max(1, map.columns)

    return Math.max(gaugesReach, mapReach)
}

/** The framed view's window, as large as the columns and the menu leave it at 16:9, centred, and the columns beside it. */
export function framedLayout(input: FramedLayoutInput): FramedLayout {
    const { width, height } = input.stage
    const widestGauges = Math.max(0, ...Object.values(input.gauges).map(size => size.width))
    const columnWidth = Math.max(COLUMN_WIDTH, MAP_WIDTH, GAUGE_INSET.side - SIDE_MARGIN + widestGauges)
    const roomAcross = width - 2 * (SIDE_MARGIN + columnWidth + GAP + VIEW_BORDER)
    const roomDown = height - VIEW_TOP - input.quickMenuTop - GAP - 2 * VIEW_BORDER
    const windowWidth = Math.max(0, Math.min(roomAcross, roomDown * 16 / 9))
    const startBelow = (reach: number) => reach === 0 ? SIDE_MARGIN : reach + GAP

    return {
        window: { left: (width - windowWidth) / 2, top: VIEW_TOP + VIEW_BORDER, width: windowWidth, height: windowWidth * 9 / 16 },
        columnWidth,
        columnTop: { left: startBelow(topCornerReach(input, 'top left')), right: startBelow(topCornerReach(input, 'top right')) },
    }
}
