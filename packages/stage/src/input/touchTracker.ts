import type { Clock, ScheduledTask, Scheduler } from '../playback/timers'
import { classifyTouch, LONG_PRESS_MILLISECONDS, staysInPlace, type TouchGesture } from './touchGestures'

/** How long after a long press or a swipe the browser's click may come. */
const SWALLOW_MILLISECONDS = 600

/**
 * Whether the click to come follows a long press or a swipe, and is not a tap. One is shared by every
 * tracker of a player, since what a long press does may draw the element under the finger anew (a
 * tile marked), whose click then comes to another component than the one that saw the press. A
 * browser sending no click after the gesture leaves nothing behind: the next click, later, is the
 * player's own.
 */
export interface SwallowedClicks {
  /** The click coming within a moment follows a gesture. */
  swallowNext(): void
  /** A new press, of any pointer: the click to come belongs to it. */
  forget(): void
  /** Whether a gesture left a click to swallow, however long ago. */
  isWaiting(): boolean
  /** Whether the click now arriving is swallowed; it answers once. */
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
 * Follows one finger through pointer events, those of touch alone: the mouse and the pen keep their
 * clicks as they are. A tap is left to the browser's own click; a long press is told as the finger
 * rests, since iPhones and iPads send no menu event for it; a swipe as the finger is lifted. The
 * click a browser may send after either is swallowed, so that a long press or a swipe never also
 * taps.
 *
 * `accepts`: whether a touch starting there is a gesture (not on a button, say). `onLongPress`
 * and `onSwipe` get the element first touched. `surroundings`: those of the player it is in.
 */
export function createTouchTracker(handlers: {
  accepts: (event: PointerEvent) => boolean
  onLongPress: (target: EventTarget | null) => void
  onSwipe?: (gesture: Extract<TouchGesture, 'swipeLeft' | 'swipeRight'>) => void
}, { scheduler, clicks }: TouchSurroundings) {
  let touch: { pointerId: number; x: number; y: number; time: number; target: EventTarget | null } | null = null
  let longPressTimer: ScheduledTask | undefined
  let fingersDown = 0
  let lastLiftTime = Number.NEGATIVE_INFINITY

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
      // The first finger down: none can be down still, should a lift have gone unseen (outside the window, say).
      if (event.isPrimary) {
        fingersDown = 0
      }
      fingersDown++
      // A second finger is a pinch, nothing of the game's.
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
      // A long press told while the finger rested: its click comes once the finger is lifted, however long after.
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
      if (gesture === 'swipeLeft' || gesture === 'swipeRight') {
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
    /** Whether the click now arriving followed a long press or a swipe, and is not a tap. */
    swallowsClick: () => clicks.take(),
    /**
     * Whether a menu event comes from a finger: Android sends one on a long press, which the
     * tracker tells itself, on every device alike.
     */
    isFromTouch(event: MouseEvent): boolean {
      return fingersDown > 0 || ('pointerType' in event && event.pointerType === 'touch') || event.timeStamp - lastLiftTime < 300
    },
    dispose: forget,
  }
}
