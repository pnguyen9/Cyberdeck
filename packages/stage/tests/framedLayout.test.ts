import { describe, expect, it } from 'vitest'
import { framedLayout, padButtonSize, type FramedLayoutInput } from '../src/player/framedLayout'

const BARE: FramedLayoutInput = {
    stage: { width: 1920, height: 1080 },
    quickMenuTop: 357,
    gauges: {},
    cardsHeight: 0,
    mapCorners: [],
    cornerMap: null,
    leaveButtonReach: 0,
    padButton: 72,
}

describe('the framed view\'s layout', () => {
    it('keeps 16:9 inside the border, centred between the columns and above the menu', () => {
        const layout = framedLayout(BARE)

        expect(layout.window.width / layout.window.height).toBeCloseTo(16 / 9)
        expect(layout.window.left).toBeCloseTo((1920 - layout.window.width) / 2)
        expect(layout.window.top + layout.window.height + 10).toBeLessThanOrEqual(1080 - 357 - 16)
        expect(layout.window.left - 10).toBeGreaterThanOrEqual(24 + layout.columnWidth + 16)
    })

    it('gives the view most of the width, the columns as narrow as a card', () => {
        const layout = framedLayout({ ...BARE, stage: { width: 1536, height: 1080 } })

        expect(layout.columnWidth).toBe(280)
        expect(layout.window.width).toBe(1536 - 2 * (24 + 280 + 16 + 10))
    })

    it('starts the cards of both columns level with the frame\'s top when nothing stands in a top corner', () => {
        expect(framedLayout(BARE).cardsTop).toBe(32)
    })

    it('starts both columns\' cards under a band as high as the higher top corner, a wide gauge leaving the columns as they are', () => {
        const layout = framedLayout({ ...BARE, gauges: { 'top left': { width: 460, height: 90 }, 'bottom left': { width: 460, height: 400 } } })

        expect(layout.columnWidth).toBe(280)
        expect(layout.bandTop).toBe(32)
        expect(layout.cardsTop).toBe(32 + 90 + 16)
    })

    it('keeps the corner map\'s room in the band whether the map shows or not, so that the cards stay where they are', () => {
        const walking = framedLayout({ ...BARE, mapCorners: ['top right'], cornerMap: { place: 'top right', columns: 7, rows: 5 } })
        const fighting = framedLayout({ ...BARE, mapCorners: ['top right'], cornerMap: null })

        expect(walking.cardsTop).toBe(32 + 200 + 16)
        expect(fighting.cardsTop).toBe(walking.cardsTop)
        expect(walking.mapWidth).toBe(280)
    })

    it('narrows a corner map taller than its room, and keeps no room for a map in a bottom corner', () => {
        const layout = framedLayout({ ...BARE, mapCorners: ['bottom right'], cornerMap: { place: 'bottom right', columns: 3, rows: 5 } })

        expect(layout.mapWidth).toBeCloseTo(200 * 3 / 5)
        expect(layout.cardsTop).toBe(32)
    })

    it('starts the left column under the leave button, the cards of both columns level under it', () => {
        const gauges = { 'top left': { width: 280, height: 90 }, 'top right': { width: 280, height: 90 } }
        const under = framedLayout({ ...BARE, leaveButtonReach: 64, gauges })

        expect([under.leftBandTop, under.bandTop]).toEqual([72, 32])
        expect(under.cardsTop).toBe(72 + 90 + 16)
        expect(framedLayout({ ...BARE, leaveButtonReach: 64 }).cardsTop).toBe(72)
        expect(framedLayout({ ...BARE, leaveButtonReach: 12 }).leftBandTop).toBe(32)
    })

    it('draws the columns smaller when they would reach the menu or the movement buttons, the view taking the width they leave', () => {
        const crowded: FramedLayoutInput = {
            ...BARE, stage: { width: 1280, height: 720 }, quickMenuTop: 317, leaveButtonReach: 80,
            gauges: { 'top left': { width: 280, height: 200 } }, mapCorners: ['top right'], cardsHeight: 230,
        }
        const layout = framedLayout(crowded)

        expect(layout.columnScale).toBeCloseTo((720 - 317 - 16 - 88) / (200 + 16 + 230))
        expect(layout.cardsTop + 230 * layout.columnScale).toBeCloseTo(720 - 317 - 16)
        expect(layout.window.left - 10).toBeGreaterThanOrEqual(24 + 280 * layout.columnScale + 16)
        expect(framedLayout({ ...crowded, stage: BARE.stage }).columnScale).toBe(1)
        expect(framedLayout({ ...crowded, cardsHeight: 2000 }).columnScale).toBeCloseTo((720 - 317 - 16 - 88) / 2216)
    })

    it('fits a column whose cards start under the other column\'s band, down to its bottom corner', () => {
        const layout = framedLayout({
            ...BARE, stage: { width: 1280, height: 720 }, quickMenuTop: 254,
            gauges: { 'top right': { width: 280, height: 200 } }, mapCorners: ['bottom left'], cardsHeight: 230,
        })

        expect(layout.columnsBottom).toBe(48 + 3 * 72 + 2 * 8 + 16)
        expect(layout.cardsTop + (230 + 16 + 200) * layout.columnScale).toBeLessThanOrEqual(720 - layout.columnsBottom + 0.01)
    })

    it('leaves the movement buttons their room, a fingertip\'s size on a touch screen drawn small, the view above them', () => {
        expect(padButtonSize(false, 0.36)).toBe(72)
        expect(padButtonSize(true, 2 / 3)).toBe(72)
        expect(padButtonSize(true, 0.36)).toBeCloseTo(44 / 0.36)
        expect(framedLayout(BARE).padRoom).toBe(272)

        const touch = framedLayout({ ...BARE, padButton: 122 })

        expect(touch.padRoom).toBe(24 + 3 * 122 + 2 * 8 + 16)
        expect(touch.window.top + touch.window.height + 10 + 16).toBeLessThanOrEqual(1080 - 48 - (3 * 122 + 2 * 8))
    })
})
