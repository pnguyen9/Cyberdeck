import { TEXTBOX_FONT_FAMILY, TEXTBOX_FONT_SIZE } from '../shared/textboxLayout'

/**
 * Waits until the browser has the text box's bundled font, so that pages are cut in it and never in
 * a font standing in while it loads. Should it fail to load, the next font of its family list is the
 * one drawn, and pages are measured in that one.
 */
export async function loadTextboxFont(): Promise<void> {
    await document.fonts.load(`${String(TEXTBOX_FONT_SIZE)}px ${TEXTBOX_FONT_FAMILY}`).catch(() => [])
}
