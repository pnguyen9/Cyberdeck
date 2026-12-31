import { TEXTBOX_FONT_SIZE, TEXTBOX_LINE_HEIGHT, TEXTBOX_MAX_LINES, TEXTBOX_PADDING, TEXTBOX_TEXT_WIDTH } from '../shared/textboxLayout'

/** The room the text box, or the message box in its place, leaves around its lines and under itself. */
export interface BoxSpacing {
    /** Its padding above its lines, which a heading reaches into, and below them. */
    paddingTop: number
    paddingBottom: number
    /** Between the box and the stage's bottom edge. */
    bottom: number
    /** The height of its lines, as a share of their usual height. */
    leading: number
}

export const USUAL_SPACING: BoxSpacing = { paddingTop: 44, paddingBottom: 40, bottom: 48, leading: 1 }
/** Under a framed view, with the interface or the text drawn larger: the lines take the room, and leave the view what they can. */
export const TIGHT_SPACING: BoxSpacing = { paddingTop: 32, paddingBottom: 16, bottom: 20, leading: 0.87 }

/** The box's borders, above and below. */
const BORDERS = 2 * 2
/** The place heading the box: its line, which the text's scale enlarges, and its margins, which reach into the padding. */
const HEADING = { line: 36, margins: 4 - 20 }

/** How high the text box's content is in a box of that height. */
export function contentHeight(boxHeight: number, spacing: BoxSpacing): number {
    return boxHeight - spacing.paddingTop - spacing.paddingBottom - BORDERS
}

/**
 * The height every box under a framed view keeps, so that neither the view nor the menu moves as a walk's message, a
 * page and a choice follow one another: the text box's with its heading and as many lines as a full page takes, more than
 * it was cut into when the text is drawn larger or the box is narrower.
 */
export function framedBoxHeight(boxWidth: number, textScale: number, spacing: BoxSpacing): number {
    const fullLines = TEXTBOX_MAX_LINES * (TEXTBOX_TEXT_WIDTH - TEXTBOX_FONT_SIZE / 2) * textScale
    const lines = Math.max(TEXTBOX_MAX_LINES, Math.ceil(fullLines / (boxWidth - 2 * TEXTBOX_PADDING)))
    const linesHeight = lines * TEXTBOX_FONT_SIZE * TEXTBOX_LINE_HEIGHT * spacing.leading

    return Math.ceil(spacing.paddingTop + spacing.paddingBottom + BORDERS + HEADING.margins + (HEADING.line + linesHeight) * textScale)
}
