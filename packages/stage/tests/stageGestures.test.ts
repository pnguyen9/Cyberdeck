import { afterEach, describe, expect, it } from 'vitest'
import { LONG_PRESS_MILLISECONDS } from '../src/input/touchGestures'
import type { ScreenClick } from '../src/input/usePlayerInput'
import { useStageGestures } from '../src/input/useStageGestures'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'

afterEach(stopScopes)

/** Where a finger lands: the stage itself, or a control of its own. */
const STAGE = { name: 'stage' } as unknown as EventTarget
const BUTTON = { name: 'button' } as unknown as EventTarget

/** The fields of a finger's pointer event the gestures read, on `target`. */
function finger(fields: { clientX?: number; timeStamp: number; target?: EventTarget }): PointerEvent {
    const { clientX = 100, timeStamp, target = STAGE } = fields

    return { pointerType: 'touch', pointerId: 1, isPrimary: true, clientX, clientY: 100, timeStamp, target } as unknown as PointerEvent
}

/** The stage's gestures over fake timers and a page whose only control is `button`, with what the player's input was told. */
function stage() {
    const timers = createFakeTimers()
    const told: string[] = []
    const clicks: ScreenClick[] = []
    const state = { isPanelOpen: false, defaultsPrevented: 0 }
    const gestures = inScope(() => useStageGestures({
        scheduler: timers.scheduler,
        clock: timers.clock,
        page: { isOnControl: target => target === BUTTON },
        isPanelOpen: () => state.isPanelOpen,
        input: {
            click: click => clicks.push(click),
            clickOver: (click, act) => {
                clicks.push(click)
                act()
            },
            openContextMenu: isFromTouch => told.push(`menu ${String(isFromTouch)}`),
            longPress: () => told.push('long press'),
            swipe: gesture => told.push(gesture),
            twoFingerTap: () => told.push('two-finger tap'),
            turnWheel: (deltaY, timeStamp) => told.push(`wheel ${String(deltaY)} at ${String(timeStamp)}`),
        },
    }))
    const mouse = (fields: { button?: number; timeStamp: number }) => ({
        button: fields.button ?? 0,
        timeStamp: fields.timeStamp,
        preventDefault: () => {
            state.defaultsPrevented += 1
        },
    }) as unknown as MouseEvent

    return { timers, gestures, told, clicks, state, mouse }
}

describe('the stage\'s gestures', () => {
    it('hand a click over the stage to the input, with what it does and whether it follows a gesture', async () => {
        const { timers, gestures, told, clicks, mouse } = stage()

        gestures.onClickOver(mouse({ timeStamp: 100 }), () => told.push('enlarged'))
        gestures.onPointerDown(finger({ timeStamp: 200 }))
        await timers.pass(LONG_PRESS_MILLISECONDS)
        gestures.onPointerUp(finger({ timeStamp: 1100 }))
        gestures.onClickOver(mouse({ timeStamp: 1110 }), () => told.push('enlarged'))
        expect(told).toEqual(['enlarged', 'long press', 'enlarged'])
        expect(clicks.map(click => click.followsGesture)).toEqual([false, true])
    })

    it('tell a long press on the stage, and the click after it follows the gesture', async () => {
        const { timers, gestures, told, clicks, mouse } = stage()

        gestures.onPointerDown(finger({ timeStamp: 0 }))
        await timers.pass(LONG_PRESS_MILLISECONDS)
        gestures.onPointerUp(finger({ timeStamp: 900 }))
        gestures.onClick(mouse({ timeStamp: 910 }))
        expect(told).toEqual(['long press'])
        expect(clicks).toEqual([{ button: 0, timeStamp: 910, followsGesture: true }])
    })

    it('tell a swipe to the right as going back, to the left as moving on', () => {
        const { gestures, told } = stage()

        gestures.onPointerDown(finger({ timeStamp: 0 }))
        gestures.onPointerUp(finger({ clientX: 300, timeStamp: 150 }))
        gestures.onPointerDown(finger({ clientX: 300, timeStamp: 1000 }))
        gestures.onPointerUp(finger({ clientX: 100, timeStamp: 1150 }))
        expect(told).toEqual(['swipeRight', 'swipeLeft'])
    })

    it('leave a touch on a control to it, and every touch to an open panel', async () => {
        const { timers, gestures, told, state } = stage()

        gestures.onPointerDown(finger({ timeStamp: 0, target: BUTTON }))
        await timers.pass(LONG_PRESS_MILLISECONDS)
        gestures.onPointerUp(finger({ timeStamp: 900, target: BUTTON }))
        state.isPanelOpen = true
        gestures.onPointerDown(finger({ timeStamp: 1000 }))
        gestures.onPointerUp(finger({ clientX: 300, timeStamp: 1150 }))
        expect(told).toEqual([])
    })

    it('leave a tap its click, and forget a long press waiting once the player is gone', async () => {
        const { timers, gestures, told, clicks, mouse } = stage()

        gestures.onPointerDown(finger({ timeStamp: 0 }))
        gestures.onPointerUp(finger({ timeStamp: 100 }))
        gestures.onClick(mouse({ timeStamp: 110 }))
        expect(clicks).toEqual([{ button: 0, timeStamp: 110, followsGesture: false }])
        gestures.onPointerDown(finger({ timeStamp: 1000 }))
        stopScopes()
        await timers.pass(LONG_PRESS_MILLISECONDS)
        expect(told).toEqual([])
    })

    it('open no browser menu: the right button does its action, told whether a finger asked', () => {
        const { gestures, told, state, mouse } = stage()

        gestures.onContextMenu(mouse({ button: 2, timeStamp: 5000 }))
        expect(state.defaultsPrevented).toBe(1)
        expect(told).toEqual(['menu false'])
    })

    it('hand the wheel\'s turns to the player\'s input', () => {
        const { gestures, told } = stage()

        gestures.onWheel({ deltaY: -120, timeStamp: 42 } as WheelEvent)
        expect(told).toEqual(['wheel -120 at 42'])
    })
})
