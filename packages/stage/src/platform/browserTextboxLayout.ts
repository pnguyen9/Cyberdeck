import type { PageLayout } from '@cyberdeck/core'
import { createTextboxLayout, TEXTBOX_FONT_FAMILY, TEXTBOX_FONT_SIZE } from '../shared/textboxLayout'

/** The text box's measures, its text measured on a canvas of the browser in the text box's font. */
export function createBrowserTextboxLayout(): PageLayout {
    const context = document.createElement('canvas').getContext('2d')

    if (context === null) {
        throw new Error('This browser cannot measure text')
    }
    context.font = `${String(TEXTBOX_FONT_SIZE)}px ${TEXTBOX_FONT_FAMILY}`
    return createTextboxLayout(text => context.measureText(text).width)
}
