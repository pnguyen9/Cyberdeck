import type { ElementSize } from '@cyberdeck/stage'
import { readonly, ref, watch, type Ref } from 'vue'

/** A point in the viewport's own pixels, from its top left corner. */
export interface ViewportPoint {
    x: number
    y: number
}

/** A rectangle drawn on the map, in the map's pixels. */
export interface MapRectangle {
    x: number
    y: number
    width: number
    height: number
}

/** The room kept between the map and the viewport's edges, at first and when a box is brought into view. */
export const MAP_MARGIN = 40
export const MINIMUM_ZOOM = 0.15
export const MAXIMUM_ZOOM = 2
export const ZOOM_STEP = 1.15
export const PAN_STEP = 80
/** How far a press may move, across and down together, before it counts as a drag, not a click. */
const CLICK_TOLERANCE = 4

const PAN_KEYS: Readonly<Record<string, ViewportPoint>> = {
    ArrowLeft: { x: PAN_STEP, y: 0 },
    ArrowRight: { x: -PAN_STEP, y: 0 },
    ArrowUp: { x: 0, y: PAN_STEP },
    ArrowDown: { x: 0, y: -PAN_STEP },
}
const ZOOM_IN_KEYS = new Set(['+', '='])
const ZOOM_OUT_KEYS = new Set(['-', '−'])

interface Press {
    start: ViewportPoint
    panAtStart: ViewportPoint
    moved: boolean
    boxId: string | null
}

/** The amount `zoom` is kept within. */
function clampedZoom(zoom: number) {
    return Math.min(MAXIMUM_ZOOM, Math.max(MINIMUM_ZOOM, zoom))
}

/** How far one side of a box must move to sit between the margins of a viewport `length` long. */
function shiftIntoView(start: number, end: number, length: number) {
    if (start < MAP_MARGIN) {
        return MAP_MARGIN - start
    }
    return end > length - MAP_MARGIN ? length - MAP_MARGIN - end : 0
}

/**
 * Where a map sits in its viewport, and how it moves: dragged, zoomed around a point, stepped with the
 * keyboard, and moved to bring a box into view. `size` is the viewport's, null until it is measured;
 * `mapWidth` the width of the whole map at full size. The pan is the map's top left corner in the
 * viewport, the zoom its scale.
 */
export function useMapViewport(size: Readonly<Ref<ElementSize | null>>, mapWidth: () => number) {
    const zoom = ref(1)
    const pan = ref<ViewportPoint>({ x: MAP_MARGIN, y: MAP_MARGIN })
    let press: Press | null = null

    /** At first, the whole width of the map in view, never larger than life. */
    const stopFitting = watch(size, measured => {
        if (measured !== null) {
            zoom.value = Math.min(1, Math.max(MINIMUM_ZOOM, (measured.contentWidth - 2 * MAP_MARGIN) / Math.max(1, mapWidth())))
            stopFitting()
        }
    })

    /**
     * A press at `point`, on the box `boxId` or on the map's ground. The box is noted on the press, so
     * that the release, wherever it lands, can select it. Only the moves from the press count, so the
     * press and the drag may give their points in any one frame, the page's included.
     */
    function pressAt(point: ViewportPoint, boxId: string | null) {
        press = { start: point, panAtStart: pan.value, moved: false, boxId }
    }

    /** The pointer pressed moved to `point`: the map follows it. */
    function dragTo(point: ViewportPoint) {
        if (press === null) {
            return
        }
        const across = point.x - press.start.x
        const down = point.y - press.start.y

        press.moved ||= Math.abs(across) + Math.abs(down) > CLICK_TOLERANCE
        pan.value = { x: press.panAtStart.x + across, y: press.panAtStart.y + down }
    }

    /**
     * The press ends. A press released without moving was a click: what it clicked is returned, a box
     * or the ground (null). A press that dragged the map gives undefined.
     */
    function release(): string | null | undefined {
        const ended = press

        press = null
        return ended === null || ended.moved ? undefined : ended.boxId
    }

    /** Zooms in or out by `factor` around a point of the viewport, which keeps what is under it in place. */
    function zoomAround(point: ViewportPoint, factor: number) {
        const next = clampedZoom(zoom.value * factor)
        const scale = next / zoom.value

        pan.value = { x: point.x - (point.x - pan.value.x) * scale, y: point.y - (point.y - pan.value.y) * scale }
        zoom.value = next
    }

    /** One turn of the wheel at `point`: towards the map (`deltaY` below 0) zooms in. */
    function wheelAt(point: ViewportPoint, deltaY: number) {
        zoomAround(point, deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP)
    }

    /** Moves the map just enough for `box` to sit inside the viewport's margins. */
    function bringIntoView(box: MapRectangle) {
        if (size.value === null) {
            return
        }
        const left = pan.value.x + box.x * zoom.value
        const top = pan.value.y + box.y * zoom.value
        const across = shiftIntoView(left, left + box.width * zoom.value, size.value.width)
        const down = shiftIntoView(top, top + box.height * zoom.value, size.value.height)

        pan.value = { x: pan.value.x + across, y: pan.value.y + down }
    }

    /**
     * A key pressed on the map: the arrows move it, + and − zoom around its middle. Says whether the
     * key was one of them, so that the page leaves it alone.
     */
    function pressKey(key: string): boolean {
        const step = PAN_KEYS[key]

        if (step !== undefined) {
            pan.value = { x: pan.value.x + step.x, y: pan.value.y + step.y }
            return true
        }

        if (ZOOM_IN_KEYS.has(key) || ZOOM_OUT_KEYS.has(key)) {
            const middle = { x: (size.value?.width ?? 0) / 2, y: (size.value?.height ?? 0) / 2 }

            zoomAround(middle, ZOOM_OUT_KEYS.has(key) ? 1 / ZOOM_STEP : ZOOM_STEP)
            return true
        }
        return false
    }

    return {
        zoom: readonly(zoom),
        pan: readonly(pan),
        pressAt,
        dragTo,
        release,
        wheelAt,
        bringIntoView,
        pressKey,
    }
}
