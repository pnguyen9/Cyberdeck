import type { PageLayout } from '@cyberdeck/core'

/**
 * The stage is laid out at this size, then scaled to the window: pages are cut for this
 * textbox once, at import, and display the same on every screen.
 */
export const STAGE_WIDTH = 1920
export const STAGE_HEIGHT = 1080

export const TEXTBOX_TEXT_WIDTH = 1520
export const TEXTBOX_FONT_SIZE = 44
/** The width pages are cut to. A small margin absorbs rounding differences between canvas measurement and text layout. */
export const TEXTBOX_LINE_WIDTH = TEXTBOX_TEXT_WIDTH - TEXTBOX_FONT_SIZE / 2
export const TEXTBOX_LINE_HEIGHT = 1.5
/** Gelasio, bundled (`fonts/textFonts.css`), draws as wide as Georgia: the systems' fonts only stand in should it fail to load. */
export const TEXTBOX_FONT_FAMILY = 'Gelasio, Georgia, "Times New Roman", serif'
export const TEXTBOX_MAX_LINES = 2
export const TEXTBOX_PADDING = 72
/** A line in a walk's message box, narrowed by the movement buttons and the compass: its pages fit the box at every interface and text size. */
const WALK_LINE_WIDTH = 960
const TEXTBOX_MARGIN = 48

/**
 * The text box is centred on the stage, as wide as its text and padding. On a stage too narrow for
 * it, it keeps the margin it has below, and its lines wrap as a larger text's do.
 */
export function textboxWidth(stageWidth: number): number {
    return Math.min(TEXTBOX_TEXT_WIDTH + 2 * TEXTBOX_PADDING, stageWidth - 2 * TEXTBOX_MARGIN)
}

/** How wide a text is drawn in the text box's font, in pixels of the stage. */
export type TextMeasurer = (text: string) => number

/** The text box's measures, its text measured by `measureText` in its font, so that pagination agrees with what it shows. */
export function createTextboxLayout(measureText: TextMeasurer): PageLayout {
    return {
        lineWidth: TEXTBOX_LINE_WIDTH,
        maxLines: TEXTBOX_MAX_LINES,
        walkLineWidth: WALK_LINE_WIDTH,
        measureText,
    }
}
