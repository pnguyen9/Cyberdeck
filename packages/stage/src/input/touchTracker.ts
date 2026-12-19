import type { Clock, ScheduledTask, Scheduler } from '../ports/timers'
import { classifyTouch, LONG_PRESS_MILLISECONDS, staysInPlace, type SwipeGesture } from './touchGestures'

/** How long after a long press or a swipe the browser's click may come. */
const SWALLOW_MILLISECONDS = 600

/**
 * Whether the click to come follows a long press or a swipe, and is not a tap.
 *
 * Every tracker of a player shares one. What a long press does may draw the element under the finger
 * anew, such as a tile being marked. The click then comes to another component than the one that saw
 * the press.
 *
 * When a browser sends no click after the gesture, nothing is left behind: the next click, later, is
 * the player's own.
 */
export interface SwallowedClicks {
    /** The click coming within a moment follows a gesture. */
    swallowNext(): void
    /** A new press, of any pointer. The click to come belongs to it. */
    forget(): void
    /** Whether a gesture left a click to swallow, however long ago. */
    isWaiting(): boolean
    /** Whether the click arriving at this moment is swallowed. It answers only once. */
    take(): boolean
}

export function createSwallowedClicks(clock: Clock): SwallowedClicks {
    let swallowedUntil = Number.NEGATIVE_INFINITY

    return {
        swallowNext() {
            swallowedUntil = clock.now() + SWALLOW_MILLISECONDS
        },
        forget() {
            swallowedUntil = Number.NEGATIVE_INFINITY
        },
        isWaiting: () => swallowedUntil !== Number.NEGATIVE_INFINITY,
        take() {
            const isSwallowed = clock.now() <= swallowedUntil

            swallowedUntil = Number.NEGATIVE_INFINITY
            return isSwallowed
        },
    }
}

/** What the trackers of one player share: the timers for long presses, and the clicks to swallow. */
export interface TouchSurroundings {
    scheduler: Scheduler
    clicks: SwallowedClicks
}

/**
 * Follows one finger through pointer events of touch alone. The mouse and the pen keep their clicks
 * as they are.
 * - A tap is left to the browser's own click.
 * - A long press is told while the finger rests, since iPhones and iPads send no menu event for it.
 * - A swipe is told when the finger is lifted.
 * - Two fingers put down and lifted within a long press's time, and no third, are a two-finger tap, told once both are up.
 *
 * The click a browser may send after a long press or a swipe is swallowed, so that neither also
 * taps.
 *
 * Handlers and surroundings:
 * - `accepts` says whether a touch starting there is a gesture. For example, a touch on a button is
 *   not.
 * - `onLongPress` gets the element first touched.
 * - `onSwipe` gets the direction of the swipe.
 * - `onTwoFingerTap` is told of a two-finger tap.
 * - `surroundings` are those of the player the tracker is in.
 */
export function createTouchTracker(handlers: {
    accepts: (event: PointerEvent) => boolean
    onLongPress: (target: EventTarget | null) => void
    onSwipe?: (gesture: SwipeGesture) => void
    onTwoFingerTap?: () => void
}, { scheduler, clicks }: TouchSurroundings) {
    let touch: { pointerId: number; x: number; y: number; time: number; target: EventTarget | null } | null = null
    let longPressTimer: ScheduledTask | undefined
    let fingersDown = 0
    let lastLiftTime = Number.NEGATIVE_INFINITY
    /** When the second finger of a two-finger tap came down: null while none may be under way. */
    let twoFingersSince: number | null = null

    const forget = () => {
        longPressTimer?.cancel()
        longPressTimer = undefined
        touch = null
    }

    return {
        onPointerDown(event: PointerEvent) {
            clicks.forget()

            if (event.pointerType !== 'touch') {
                return
            }

            // The first finger down means no other finger is still down. Counting starts again, in case a
            // lift went unseen, for example outside the window.
            if (event.isPrimary) {
                fingersDown = 0
                twoFingersSince = null
            }
            fingersDown++
            twoFingersSince = fingersDown === 2 && handlers.accepts(event) ? event.timeStamp : null

            // A second finger makes a pinch, which is not for the game.
            if (touch !== null || fingersDown > 1 || !handlers.accepts(event)) {
                forget()
                return
            }
            touch = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, target: event.target }
            longPressTimer = scheduler.start(() => {
                const pressed = touch

                forget()

                if (pressed !== null) {
                    clicks.swallowNext()
                    handlers.onLongPress(pressed.target)
                }
            }, LONG_PRESS_MILLISECONDS)
        },
        onPointerMove(event: PointerEvent) {
            if (
                touch?.pointerId === event.pointerId
                && longPressTimer !== undefined
                && !staysInPlace(event.clientX - touch.x, event.clientY - touch.y)
            ) {
                longPressTimer.cancel()
                longPressTimer = undefined
            }
        },
        onPointerUp(event: PointerEvent) {
            if (event.pointerType !== 'touch') {
                return
            }
            fingersDown = Math.max(0, fingersDown - 1)
            lastLiftTime = event.timeStamp

            if (fingersDown === 0 && twoFingersSince !== null && event.timeStamp - twoFingersSince <= LONG_PRESS_MILLISECONDS) {
                twoFingersSince = null
                clicks.swallowNext()
                handlers.onTwoFingerTap?.()
                return
            }

            // A long press was told while the finger rested. Its click comes once the finger is lifted,
            // however long after.
            if (clicks.isWaiting()) {
                clicks.swallowNext()
            }
            const lifted = touch

            if (lifted?.pointerId !== event.pointerId) {
                return
            }
            forget()
            const gesture = classifyTouch({
                dx: event.clientX - lifted.x,
                dy: event.clientY - lifted.y,
                durationMs: event.timeStamp - lifted.time,
            })

            if (gesture !== 'tap' && gesture !== 'longPress' && gesture !== 'none') {
                clicks.swallowNext()
                handlers.onSwipe?.(gesture)
            }
        },
        onPointerCancel(event: PointerEvent) {
            if (event.pointerType === 'touch') {
                fingersDown = Math.max(0, fingersDown - 1)
                lastLiftTime = event.timeStamp

                if (touch?.pointerId === event.pointerId) {
                    forget()
                }
            }
        },
        /** Whether the click arriving at this moment followed a long press or a swipe, and is not a tap. */
        swallowsClick: () => clicks.take(),
        /**
         * Whether a menu event comes from a finger. Android sends one on a long press, but the tracker
         * tells long presses itself, the same way on every device.
         */
        isFromTouch(event: MouseEvent): boolean {
            return fingersDown > 0 || ('pointerType' in event && event.pointerType === 'touch') || event.timeStamp - lastLiftTime < 300
        },
        dispose: forget,
    }
}
