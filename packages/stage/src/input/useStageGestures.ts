import { onScopeDispose } from 'vue'
import type { Clock, Scheduler } from '../ports/timers'
import type { PlayerPagePort } from './playerPage'
import { createSwallowedClicks, createTouchTracker, type TouchSurroundings } from './touchTracker'
import type { PlayerInput } from './usePlayerInput'

export interface StageGesturesDependencies {
    scheduler: Scheduler
    clock: Clock
    page: Pick<PlayerPagePort, 'isOnControl'>
    /** An open panel handles its own touches. */
    isPanelOpen: () => boolean
    input: Pick<PlayerInput, 'click' | 'clickOver' | 'openContextMenu' | 'longPress' | 'swipe' | 'twoFingerTap' | 'turnWheel'>
}

/** The pointer, click, menu and wheel events of the stage, which the stage's element hands over. */
export interface StageGestures {
    /** Shared with the grid's tiles, whose long press may come to the stage as a click. */
    touchSurroundings: TouchSurroundings
    onPointerDown: (event: PointerEvent) => void
    onPointerMove: (event: PointerEvent) => void
    onPointerUp: (event: PointerEvent) => void
    onPointerCancel: (event: PointerEvent) => void
    onClick: (event: MouseEvent) => void
    /** A click on something over the stage, such as a card or its close-up, does what `act` does. */
    onClickOver: (event: MouseEvent, act: () => void) => void
    /** The right button opens no browser menu over the game: it does what it is bound to. */
    onContextMenu: (event: MouseEvent) => void
    onWheel: (event: WheelEvent) => void
}

/**
 * A finger, a mouse or a wheel on the stage, as the player's inputs. A tap is the browser's click,
 * and a long press does the right button's action. A swipe to the right goes back, and a swipe to the
 * left moves on; a two-finger tap backs out of a choice. A touch starting on a control of its own (a button, a field, a grid's tile) is left
 * to it, and an open panel handles its own touches. The long press waiting is forgotten with the
 * scope.
 */
export function useStageGestures(dependencies: StageGesturesDependencies): StageGestures {
    const { page, input } = dependencies
    const touchSurroundings: TouchSurroundings = { scheduler: dependencies.scheduler, clicks: createSwallowedClicks(dependencies.clock) }
    const touch = createTouchTracker({
        accepts: event => !dependencies.isPanelOpen() && !page.isOnControl(event.target),
        onLongPress: input.longPress,
        onSwipe: input.swipe,
        onTwoFingerTap: input.twoFingerTap,
    }, touchSurroundings)

    onScopeDispose(touch.dispose)
    return {
        touchSurroundings,
        onPointerDown: event => touch.onPointerDown(event),
        onPointerMove: event => touch.onPointerMove(event),
        onPointerUp: event => touch.onPointerUp(event),
        onPointerCancel: event => touch.onPointerCancel(event),
        onClick: event => {
            input.click({ button: event.button, timeStamp: event.timeStamp, followsGesture: touch.swallowsClick() })
        },
        onClickOver: (event, act) => {
            input.clickOver({ button: event.button, timeStamp: event.timeStamp, followsGesture: touch.swallowsClick() }, act)
        },
        onContextMenu: event => {
            event.preventDefault()
            input.openContextMenu(touch.isFromTouch(event))
        },
        onWheel: event => {
            input.turnWheel(event.deltaY, event.timeStamp)
        },
    }
}
