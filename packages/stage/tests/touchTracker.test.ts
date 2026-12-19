import { describe, expect, it } from 'vitest'
import { LONG_PRESS_MILLISECONDS } from '../src/input/touchGestures'
import { createSwallowedClicks, createTouchTracker, type TouchSurroundings } from '../src/input/touchTracker'
import { createFakeTimers } from './fakeTimers'

/** The fields of a pointer event the tracker reads, the rest left out. */
function pointer(fields: { pointerType?: string; clientX?: number; timeStamp: number }): PointerEvent {
    const { pointerType = 'touch', clientX = 100, timeStamp } = fields

    return { pointerType, pointerId: 1, isPrimary: true, clientX, clientY: 100, timeStamp, target: 'tile' } as unknown as PointerEvent
}

/** Two trackers of one player, as the stage and a grid have, with what each was told. */
function player() {
    const timers = createFakeTimers()
    const surroundings: TouchSurroundings = { scheduler: timers.scheduler, clicks: createSwallowedClicks(timers.clock) }
    const pressed: unknown[] = []
    const swiped: string[] = []
    const stage = createTouchTracker(
        { accepts: () => true, onLongPress: target => pressed.push(target), onSwipe: gesture => swiped.push(gesture) },
        surroundings,
    )
    const grid = createTouchTracker({ accepts: () => true, onLongPress: target => pressed.push(target) }, surroundings)

    return { timers, stage, grid, pressed, swiped }
}

describe('createTouchTracker', () => {
    it('tells a long press as the finger rests, and swallows the click that follows it, in another tracker too', async () => {
        const { timers, stage, grid, pressed } = player()

        grid.onPointerDown(pointer({ timeStamp: 0 }))
        await timers.pass(LONG_PRESS_MILLISECONDS)
        expect(pressed).toEqual(['tile'])
        grid.onPointerUp(pointer({ timeStamp: 2000 }))
        expect(stage.swallowsClick()).toBe(true)
        expect(grid.swallowsClick()).toBe(false)
    })

    it('leaves a tap its click', async () => {
        const { timers, stage, pressed } = player()

        stage.onPointerDown(pointer({ timeStamp: 0 }))
        await timers.pass(100)
        stage.onPointerUp(pointer({ timeStamp: 100 }))
        expect(stage.swallowsClick()).toBe(false)
        await timers.pass(LONG_PRESS_MILLISECONDS)
        expect(pressed).toEqual([])
    })

    it('swallows the click after a swipe only while it may still come', async () => {
        const { timers, stage, swiped } = player()

        stage.onPointerDown(pointer({ timeStamp: 0 }))
        stage.onPointerUp(pointer({ clientX: 300, timeStamp: 150 }))
        await timers.pass(500)
        expect(stage.swallowsClick()).toBe(true)
        stage.onPointerDown(pointer({ timeStamp: 1000 }))
        stage.onPointerUp(pointer({ clientX: 300, timeStamp: 1150 }))
        await timers.pass(700)
        expect(stage.swallowsClick()).toBe(false)
        expect(swiped).toEqual(['swipeRight', 'swipeRight'])
    })

    it('forgets a swallowed click when a new press begins, of the mouse too', async () => {
        const { timers, stage } = player()

        stage.onPointerDown(pointer({ timeStamp: 0 }))
        await timers.pass(LONG_PRESS_MILLISECONDS)
        stage.onPointerDown(pointer({ pointerType: 'mouse', timeStamp: 1000 }))
        expect(stage.swallowsClick()).toBe(false)
    })

    it('calls off the long press of a finger that moves away', async () => {
        const { timers, stage, pressed } = player()

        stage.onPointerDown(pointer({ timeStamp: 0 }))
        stage.onPointerMove(pointer({ clientX: 160, timeStamp: 50 }))
        await timers.pass(LONG_PRESS_MILLISECONDS)
        expect(pressed).toEqual([])
        expect(timers.waitingCount()).toBe(0)
    })

    it('tells a quick two-finger tap once both fingers are up, and not a slow one or a third finger', () => {
        const timers = createFakeTimers()
        const tapped: number[] = []
        const tracker = createTouchTracker(
            { accepts: () => true, onLongPress: () => {}, onTwoFingerTap: () => tapped.push(timers.clock.now()) },
            { scheduler: timers.scheduler, clicks: createSwallowedClicks(timers.clock) },
        )
        const finger = (pointerId: number, timeStamp: number) =>
            ({ pointerType: 'touch', pointerId, isPrimary: pointerId === 1, clientX: 100, clientY: 100, timeStamp, target: null }) as unknown as PointerEvent

        tracker.onPointerDown(finger(1, 0))
        tracker.onPointerDown(finger(2, 20))
        tracker.onPointerUp(finger(2, 120))
        tracker.onPointerUp(finger(1, 140))
        expect(tapped).toHaveLength(1)
        expect(tracker.swallowsClick()).toBe(true)
        tracker.onPointerDown(finger(1, 1000))
        tracker.onPointerDown(finger(2, 1020))
        tracker.onPointerUp(finger(2, 1020 + LONG_PRESS_MILLISECONDS + 1))
        tracker.onPointerUp(finger(1, 1600))
        tracker.onPointerDown(finger(1, 2000))
        tracker.onPointerDown(finger(2, 2010))
        tracker.onPointerDown(finger(3, 2020))
        tracker.onPointerUp(finger(3, 2050))
        tracker.onPointerUp(finger(2, 2060))
        tracker.onPointerUp(finger(1, 2070))
        expect(tapped).toHaveLength(1)
    })
})
