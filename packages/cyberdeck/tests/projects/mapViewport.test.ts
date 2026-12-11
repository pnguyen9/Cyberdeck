import type { ElementSize } from '@cyberdeck/stage'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { MAP_MARGIN, MAXIMUM_ZOOM, MINIMUM_ZOOM, PAN_STEP, useMapViewport, ZOOM_STEP } from '../../src/projects/useMapViewport'

afterEach(stopScopes)

const sizeOf = (width: number, height: number): ElementSize => ({ width, height, contentWidth: width, contentHeight: height })

/** A viewport over a map `mapWidth` wide, already measured at 800 by 600 unless told otherwise. */
async function viewportOver(mapWidth: number, size: ElementSize | null = sizeOf(800, 600)) {
    const measured = shallowRef<ElementSize | null>(null)
    const viewport = inScope(() => useMapViewport(measured, () => mapWidth))

    measured.value = size
    await nextTick()
    return { viewport, measured }
}

describe('useMapViewport', () => {
    it('fits the whole width of the map once the viewport is measured, never larger than life', async () => {
        expect((await viewportOver(1440)).viewport.zoom.value).toBe(0.5)
        expect((await viewportOver(300)).viewport.zoom.value).toBe(1)
        expect((await viewportOver(100_000)).viewport.zoom.value).toBe(MINIMUM_ZOOM)
    })

    it('fits once only, a later size leaving the zoom alone', async () => {
        const { viewport, measured } = await viewportOver(1440)

        measured.value = sizeOf(400, 600)
        await nextTick()
        expect(viewport.zoom.value).toBe(0.5)
    })

    it('starts at full size with the map a margin away from the corner', async () => {
        const { viewport } = await viewportOver(1440, null)

        expect(viewport.zoom.value).toBe(1)
        expect(viewport.pan.value).toEqual({ x: MAP_MARGIN, y: MAP_MARGIN })
    })

    it('follows a drag, and gives no click once the press moved', async () => {
        const { viewport } = await viewportOver(300)

        viewport.pressAt({ x: 100, y: 100 }, 'box-1')
        viewport.dragTo({ x: 130, y: 90 })
        expect(viewport.pan.value).toEqual({ x: MAP_MARGIN + 30, y: MAP_MARGIN - 10 })
        expect(viewport.release()).toBeUndefined()
    })

    it('takes a press that moved a few pixels only as a click on what it pressed', async () => {
        const { viewport } = await viewportOver(300)

        viewport.pressAt({ x: 100, y: 100 }, 'box-1')
        viewport.dragTo({ x: 102, y: 102 })
        expect(viewport.release()).toBe('box-1')
        viewport.pressAt({ x: 100, y: 100 }, null)
        expect(viewport.release()).toBeNull()
    })

    it('ignores moves and releases with no press', async () => {
        const { viewport } = await viewportOver(300)

        viewport.dragTo({ x: 500, y: 500 })
        expect(viewport.pan.value).toEqual({ x: MAP_MARGIN, y: MAP_MARGIN })
        expect(viewport.release()).toBeUndefined()
    })

    it('zooms with the wheel around the pointer, keeping what is under it in place', async () => {
        const { viewport } = await viewportOver(300)
        const point = { x: 200, y: 140 }
        const underPoint = () => ({
            x: (point.x - viewport.pan.value.x) / viewport.zoom.value,
            y: (point.y - viewport.pan.value.y) / viewport.zoom.value,
        })
        const before = underPoint()

        viewport.wheelAt(point, -1)
        expect(viewport.zoom.value).toBeCloseTo(ZOOM_STEP)
        expect(underPoint().x).toBeCloseTo(before.x)
        expect(underPoint().y).toBeCloseTo(before.y)
        viewport.wheelAt(point, 1)
        viewport.wheelAt(point, 1)
        expect(viewport.zoom.value).toBeCloseTo(1 / ZOOM_STEP)
    })

    it('keeps the zoom between its least and its most', async () => {
        const { viewport } = await viewportOver(300)

        for (let turn = 0; turn < 40; turn++) {
            viewport.wheelAt({ x: 0, y: 0 }, -1)
        }
        expect(viewport.zoom.value).toBe(MAXIMUM_ZOOM)

        for (let turn = 0; turn < 40; turn++) {
            viewport.wheelAt({ x: 0, y: 0 }, 1)
        }
        expect(viewport.zoom.value).toBe(MINIMUM_ZOOM)
    })

    it('moves the map with the arrows and zooms around its middle with + and −', async () => {
        const { viewport } = await viewportOver(300)

        expect(viewport.pressKey('ArrowRight')).toBe(true)
        expect(viewport.pressKey('ArrowDown')).toBe(true)
        expect(viewport.pan.value).toEqual({ x: MAP_MARGIN - PAN_STEP, y: MAP_MARGIN - PAN_STEP })
        expect(viewport.pressKey('ArrowLeft')).toBe(true)
        expect(viewport.pressKey('ArrowUp')).toBe(true)
        expect(viewport.pan.value).toEqual({ x: MAP_MARGIN, y: MAP_MARGIN })

        expect(viewport.pressKey('+')).toBe(true)
        expect(viewport.zoom.value).toBeCloseTo(ZOOM_STEP)
        expect(viewport.pan.value.x).toBeCloseTo(400 - (400 - MAP_MARGIN) * ZOOM_STEP)
        expect(viewport.pan.value.y).toBeCloseTo(300 - (300 - MAP_MARGIN) * ZOOM_STEP)
        expect(viewport.pressKey('−')).toBe(true)
        expect(viewport.pressKey('=')).toBe(true)
        expect(viewport.pressKey('-')).toBe(true)
        expect(viewport.zoom.value).toBeCloseTo(1)
    })

    it('leaves other keys to the page', async () => {
        const { viewport } = await viewportOver(300)

        expect(viewport.pressKey('Enter')).toBe(false)
        expect(viewport.pressKey('a')).toBe(false)
        expect(viewport.pan.value).toEqual({ x: MAP_MARGIN, y: MAP_MARGIN })
        expect(viewport.zoom.value).toBe(1)
    })

    it('brings a box into view just inside the margins, and leaves one already in view', async () => {
        const { viewport } = await viewportOver(300)

        viewport.bringIntoView({ x: 100, y: 100, width: 200, height: 80 })
        expect(viewport.pan.value).toEqual({ x: MAP_MARGIN, y: MAP_MARGIN })

        viewport.bringIntoView({ x: 900, y: 700, width: 200, height: 80 })
        expect(viewport.pan.value).toEqual({ x: 800 - MAP_MARGIN - 1100, y: 600 - MAP_MARGIN - 780 })

        viewport.bringIntoView({ x: 0, y: 0, width: 200, height: 80 })
        expect(viewport.pan.value).toEqual({ x: MAP_MARGIN, y: MAP_MARGIN })
    })

    it('brings nothing into view before the viewport is measured', async () => {
        const { viewport } = await viewportOver(300, null)

        viewport.bringIntoView({ x: 900, y: 700, width: 200, height: 80 })
        expect(viewport.pan.value).toEqual({ x: MAP_MARGIN, y: MAP_MARGIN })
    })
})
