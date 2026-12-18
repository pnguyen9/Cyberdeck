import { describe, expect, it } from 'vitest'
import { createTextboxLayout, TEXTBOX_MAX_LINES } from '../src/shared/textboxLayout'

describe('the text box\'s layout', () => {
    it('measures text with the measurer it is given, on lines of the text box', () => {
        const layout = createTextboxLayout(text => text.length * 10)

        expect(layout.measureText('four')).toBe(40)
        expect(layout.maxLines).toBe(TEXTBOX_MAX_LINES)
        expect(layout.lineWidth).toBeGreaterThan(0)
    })
})
