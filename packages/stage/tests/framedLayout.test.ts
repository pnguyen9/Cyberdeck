import { describe, expect, it } from 'vitest'
import { framedLayout } from '../src/player/framedLayout'

describe('the framed view\'s layout', () => {
    it('keeps 16:9 inside the border, centred between the columns and above the menu', () => {
        const layout = framedLayout({ stage: { width: 1920, height: 1080 }, quickMenuTop: 357, gauges: {}, cornerMap: null })

        expect(layout.window.width / layout.window.height).toBeCloseTo(16 / 9)
        expect(layout.window.left).toBeCloseTo((1920 - layout.window.width) / 2)
        expect(layout.window.top + layout.window.height + 10).toBeLessThanOrEqual(1080 - 357 - 16)
        expect(layout.window.left - 10).toBeGreaterThanOrEqual(24 + layout.columnWidth + 16)
        expect(layout.columnTop).toEqual({ left: 24, right: 24 })
    })

    it('widens the columns for a wide gauge, and starts each column under what stands in its top corner', () => {
        const layout = framedLayout({
            stage: { width: 1920, height: 1080 },
            quickMenuTop: 357,
            gauges: { 'top left': { width: 400, height: 70 } },
            cornerMap: { place: 'top right', columns: 7, rows: 5 },
        })

        expect(layout.columnWidth).toBe(48 - 24 + 400)
        expect(layout.columnTop.left).toBe(36 + 70 + 16)
        expect(layout.columnTop.right).toBeCloseTo(24 + 18 + 262 * 5 / 7 + 16)
        expect(layout.window.left - 10).toBeGreaterThanOrEqual(24 + layout.columnWidth + 16)
    })
})
