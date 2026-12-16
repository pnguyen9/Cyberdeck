import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import type { ElementSize, ObserveSize } from '../src/app/observedSize'
import { followScrollEdges } from '../src/app/useScrollEdges'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

/** What the scroll edges read of an element: where it is scrolled, and its sizes. */
interface ScrollBox {
    scrollLeft: number
    scrollTop: number
    clientWidth: number
    clientHeight: number
    scrollWidth: number
    scrollHeight: number
    offsetWidth: number
    offsetHeight: number
}

/** A list 100 by 50 showing content 300 by 200, at its start, with scrollbars 10 wide. */
function scrollBox(): ScrollBox {
    return {
        scrollLeft: 0,
        scrollTop: 0,
        clientWidth: 90,
        clientHeight: 40,
        scrollWidth: 300,
        scrollHeight: 200,
        offsetWidth: 100,
        offsetHeight: 50,
    }
}

/** An observer that measures nothing itself: `resize` tells every element watched that its size changed. */
function fakeObserver() {
    const watched = new Set<(size: ElementSize) => void>()
    const observe: ObserveSize = (_element, onSize) => {
        watched.add(onSize)
        return () => watched.delete(onSize)
    }
    const resize = () => watched.forEach(onSize => onSize({ width: 1, height: 1, contentWidth: 1, contentHeight: 1 }))

    return { observe, resize }
}

/** The edges of `box`, followed once it is drawn. */
async function edgesOf(box: ScrollBox) {
    const { observe, resize } = fakeObserver()
    const element = shallowRef(box as unknown as HTMLElement)
    const edges = inScope(() => followScrollEdges(observe, element))

    await nextTick()
    resize()
    await nextTick()
    return edges
}

describe('the scroll edges', () => {
    it('show more beyond the end, and the room the scrollbars take, once the element is measured', async () => {
        const edges = await edgesOf(scrollBox())

        expect([edges.moreLeft.value, edges.moreRight.value, edges.moreUp.value, edges.moreDown.value]).toEqual([false, true, false, true])
        expect([edges.scrollbarRight.value, edges.scrollbarBottom.value]).toEqual([10, 10])
    })

    it('follow the scrolling, a pixel short of an edge counting as reaching it', async () => {
        const box = scrollBox()
        const edges = await edgesOf(box)

        box.scrollLeft = 209
        box.scrollTop = 159
        edges.measure()
        expect([edges.moreLeft.value, edges.moreRight.value, edges.moreUp.value, edges.moreDown.value]).toEqual([true, false, true, false])
        box.scrollLeft = 1
        box.scrollTop = 1
        edges.measure()
        expect([edges.moreLeft.value, edges.moreRight.value, edges.moreUp.value, edges.moreDown.value]).toEqual([false, true, false, true])
    })

    it('show nothing more where everything fits', async () => {
        const edges = await edgesOf({ ...scrollBox(), scrollWidth: 90, scrollHeight: 40, offsetWidth: 90, offsetHeight: 40 })

        expect([edges.moreLeft.value, edges.moreRight.value, edges.moreUp.value, edges.moreDown.value]).toEqual([false, false, false, false])
        expect([edges.scrollbarRight.value, edges.scrollbarBottom.value]).toEqual([0, 0])
    })
})
