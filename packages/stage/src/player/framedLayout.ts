import type { GaugePlace } from '@cyberdeck/core'
import type { GaugeStackSizes } from './gaugeLayout'
import { CORNER_MAP_WINDOW } from './dungeonMapDrawing'

/**
 * Where a walk's or a street's framed view stands, and the columns beside it: the party's cards, the gauges and the
 * corner map. The view keeps the stage's 16:9 inside its border, so that the stage's characters and foes, drawn inside
 * it, keep their places; it takes what the columns, the row of menu buttons and the movement buttons leave, and never
 * stands over a gauge or the map. Above the cards, a band on each side holds what stands in its top corner: the gauges,
 * and the corner map, whose room is kept while it is not shown (during a scene the walk plays, along a street), so that
 * the cards of both columns start at the same height and stay there. The left band starts under the leave button, which
 * stands over the stage's top left corner.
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

/** A movement button's side, on a screen with a mouse. */
const PAD_BUTTON = 72
/** The least side of a movement button on a touch screen, in the screen's own pixels: a fingertip's. */
const TOUCH_TARGET = 44
/** Between the movement buttons, around their cross on the stage's right and bottom edges, and on its left. */
const PAD_GAP = 8
const PAD_MARGIN = { right: 24, bottom: 48, left: 16 }

/** Between the leave button over the stage's top left corner and the column under it. */
export const LEAVE_BUTTON_GAP = 8

/**
 * A movement button's side, in the interface's pixels: 72, or larger on a touch screen whose stage is drawn so small
 * that 72 would be under a fingertip's size. `screenPixels` is how many of the screen's pixels an interface pixel takes.
 */
export function padButtonSize(isTouchScreen: boolean, screenPixels: number): number {
    return isTouchScreen && screenPixels > 0 ? Math.max(PAD_BUTTON, TOUCH_TARGET / screenPixels) : PAD_BUTTON
}

/** The movement buttons' cross, three buttons across and down and the gaps between them. */
function padSide(button: number): number {
    return 3 * button + 2 * PAD_GAP
}

/** A rectangle of the interface's stage, from its top left corner. */
export interface ViewWindow {
    left: number
    top: number
    width: number
    height: number
}

/** The framed view's window, inside its border, the columns beside it, and the movement buttons. */
export interface FramedLayout {
    window: ViewWindow
    columnWidth: number
    /** Where the band above the right column starts, which the gauges and the corner map in the top corner stand in. */
    bandTop: number
    /** Where the band above the left column starts: under the leave button over the stage's top left corner. */
    leftBandTop: number
    /** Where the cards of both columns start, under the band. */
    cardsTop: number
    /** The corner map's width, fitted to the column and to its room in the band. */
    mapWidth: number
    /** A movement button's side. */
    padButton: number
    /**
     * The room the movement buttons take in the stage's lower right corner, beside the message box and the menu's row:
     * their cross and its margins.
     */
    padRoom: number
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
    /** How far down from the stage's top edge the leave button over its top left corner reaches. 0 for not at all. */
    leaveButtonReach: number
    /** A movement button's side, `padButtonSize`. */
    padButton: number
}

/** The room a corner map takes in the band: the column's width, and the height the largest corner map has at that width. */
const MAP_ROOM = { width: COLUMN_WIDTH, height: COLUMN_WIDTH * CORNER_MAP_WINDOW.rows / CORNER_MAP_WINDOW.columns }

/** How high the band above a column is: what its top corner holds, its gauges or a corner map's room. 0 for nothing. */
function bandHeight(input: FramedLayoutInput, place: 'top left' | 'top right'): number {
    return Math.max(input.gauges[place]?.height ?? 0, input.mapCorners.includes(place) ? MAP_ROOM.height : 0)
}

/** Where a column's cards could start, under its band: the band's top, or a gap under what the band holds. */
function underBand(bandTop: number, band: number): number {
    return band === 0 ? bandTop : bandTop + band + GAP
}

/** The corner map's width: the column's, or less for a map taller than its room. */
function mapWidth(map: CornerMapShape | null): number {
    return map === null ? MAP_ROOM.width : Math.min(MAP_ROOM.width, MAP_ROOM.height * map.columns / Math.max(1, map.rows))
}

/**
 * The framed view's window, as large as the columns, the menu and the movement buttons leave it at 16:9, centred; the
 * columns beside it, the left one under the leave button, the cards of both starting at the same height; and the
 * movement buttons' room.
 */
export function framedLayout(input: FramedLayoutInput): FramedLayout {
    const { width, height } = input.stage
    const padTop = PAD_MARGIN.bottom + padSide(input.padButton)
    const roomAcross = width - 2 * (SIDE_MARGIN + COLUMN_WIDTH + GAP + VIEW_BORDER)
    const roomDown = height - VIEW_TOP - Math.max(input.quickMenuTop, padTop) - GAP - 2 * VIEW_BORDER
    const windowWidth = Math.max(0, Math.min(roomAcross, roomDown * 16 / 9))
    const leftBandTop = input.leaveButtonReach > 0 ? Math.max(VIEW_TOP, input.leaveButtonReach + LEAVE_BUTTON_GAP) : VIEW_TOP

    return {
        window: { left: (width - windowWidth) / 2, top: VIEW_TOP + VIEW_BORDER, width: windowWidth, height: windowWidth * 9 / 16 },
        columnWidth: COLUMN_WIDTH,
        bandTop: VIEW_TOP,
        leftBandTop,
        cardsTop: Math.max(underBand(leftBandTop, bandHeight(input, 'top left')), underBand(VIEW_TOP, bandHeight(input, 'top right'))),
        mapWidth: mapWidth(input.cornerMap),
        padButton: input.padButton,
        padRoom: PAD_MARGIN.right + padSide(input.padButton) + PAD_MARGIN.left,
    }
}
