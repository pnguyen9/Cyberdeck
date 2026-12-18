import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { followSize, type ElementSize, type ObserveSize } from '../src/app/observedSize'
import { filledStage } from '../src/player/stageWindow'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../src/shared/textboxLayout'
import { inScope, stopScopes } from './effectScopes'

/** An observer that measures nothing itself: `resize` hands an element watched its new size. */
function fakeObserver() {
    const watched = new Map<HTMLElement, (size: ElementSize) => void>()
    const observe: ObserveSize = (element, onSize) => {
        watched.set(element, onSize)
        return () => watched.delete(element)
    }
    const resize = (element: HTMLElement, width: number, height: number) =>
        watched.get(element)?.({ width, height, contentWidth: width - 2, contentHeight: height - 2 })

    return { observe, watched, resize }
}

/** Stands for an element: the observer only keeps it. */
const element = (name: string) => ({ name }) as unknown as HTMLElement

describe('an observed size', () => {
    afterEach(stopScopes)

    it('follows the element once it is drawn, and is null while there is none', async () => {
        const { observe, watched, resize } = fakeObserver()
        const box = element('box')
        const shown = shallowRef<HTMLElement | null>(null)
        const size = inScope(() => followSize(observe, shown))

        await nextTick()
        expect(size.value).toBe(null)
        shown.value = box
        await nextTick()
        expect([...watched.keys()]).toEqual([box])
        resize(box, 100, 50)
        expect(size.value).toEqual({ width: 100, height: 50, contentWidth: 98, contentHeight: 48 })
        shown.value = null
        await nextTick()
        expect(watched.size).toBe(0)
        expect(size.value).toBe(null)
    })

    it('keeps the old element\'s size until the new one is measured, and stops watching with its scope', async () => {
        const { observe, watched, resize } = fakeObserver()
        const first = element('first')
        const second = element('second')
        const shown = shallowRef<HTMLElement | null>(first)
        const size = inScope(() => followSize(observe, () => shown.value))

        await nextTick()
        resize(first, 10, 10)
        shown.value = second
        await nextTick()
        expect([...watched.keys()]).toEqual([second])
        expect(size.value?.width).toBe(10)
        resize(second, 20, 20)
        expect(size.value?.width).toBe(20)
        stopScopes()
        expect(watched.size).toBe(0)
    })
})

describe('the stage filling an element', () => {
    it('scales the stage to fit, and stretches it the other way to fill', () => {
        expect(filledStage(STAGE_WIDTH / 2, STAGE_HEIGHT)).toEqual({ scale: 0.5, width: STAGE_WIDTH, height: STAGE_HEIGHT * 2 })
    })

    it('is scaled to 0 in an element without a size', () => {
        expect(filledStage(0, 0)).toEqual({ scale: 0, width: STAGE_WIDTH, height: STAGE_HEIGHT })
    })
})
