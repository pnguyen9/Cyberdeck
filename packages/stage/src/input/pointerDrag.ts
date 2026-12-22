/**
 * A pointer's press, move or release, in the window's pixels: a mouse, a finger or a pen alike. `isTouch`: a finger,
 * whose press only drags once it moves mostly sideways, a move mostly up or down scrolling the list instead.
 */
export interface PointerPlace {
    pointerId: number
    x: number
    y: number
    isTouch?: boolean
}

/**
 * What a drag of an item of a list does, the list telling which item stands under a point. `start` is told once the
 * pointer has moved past the threshold, `over` as it moves on (null between items), `drop` as it is let go of over an
 * item or none, `cancel` when the browser takes the pointer away. `tap` is told of a press let go of without a drag.
 */
export interface PointerDragHandlers<Key> {
    itemAt: (x: number, y: number) => Key | null
    tap: (key: Key) => void
    start: (key: Key) => void
    over: (key: Key | null) => void
    drop: (key: Key | null) => void
    cancel: () => void
}

/** How far, in the window's pixels, a pointer moves before a press becomes a drag: a tap that wobbles stays a tap. */
export const DRAG_THRESHOLD = 8

export interface PointerDrag {
    /** A press: true when it lands on an item, which the list then follows. */
    down: (place: PointerPlace) => boolean
    /** A move: how far the pointer is from where it was pressed while it drags, null before or without a drag. */
    move: (place: PointerPlace) => { x: number; y: number } | null
    /** A release, ending a drag or a tap: true when it ended either, the click that may follow then being theirs. */
    up: (place: PointerPlace) => boolean
    cancel: (pointerId: number) => void
}

/**
 * Follows one pointer pressed on an item of a list, through the moves that drag it, to the item it is let go of over.
 * A press that never moves past the threshold is no drag but a tap of the item, told as it is let go of, so that a
 * browser sending no click after a touch taps all the same. A finger starting mostly up or down is left to scroll the
 * list, so that the items may both scroll under a finger and be dragged by it. Plain logic, without a page: the list hands it the
 * pointer's places and says which item stands where.
 */
export function createPointerDrag<Key>(handlers: PointerDragHandlers<Key>, threshold = DRAG_THRESHOLD): PointerDrag {
    let press: { pointerId: number; x: number; y: number; key: Key; isDragging: boolean; isTouch: boolean } | null = null

    return {
        down: ({ pointerId, x, y, isTouch = false }) => {
            const key = press === null ? handlers.itemAt(x, y) : null

            if (key !== null) {
                press = { pointerId, x, y, key, isDragging: false, isTouch }
            }
            return key !== null
        },
        move: ({ pointerId, x, y }) => {
            if (press?.pointerId !== pointerId) {
                return null
            }

            if (!press.isDragging && Math.hypot(x - press.x, y - press.y) < threshold) {
                return null
            }

            if (!press.isDragging && press.isTouch && Math.abs(y - press.y) > Math.abs(x - press.x)) {
                // The finger scrolls the list: the press is neither a drag nor a tap.
                press = null
                return null
            }

            if (!press.isDragging) {
                press.isDragging = true
                handlers.start(press.key)
            }
            handlers.over(handlers.itemAt(x, y))
            return { x: x - press.x, y: y - press.y }
        },
        up: ({ pointerId, x, y }) => {
            if (press?.pointerId !== pointerId) {
                return false
            }
            const { isDragging, key } = press

            press = null

            if (isDragging) {
                handlers.drop(handlers.itemAt(x, y))
            } else {
                handlers.tap(key)
            }
            return true
        },
        cancel: pointerId => {
            if (press?.pointerId === pointerId) {
                const wasDragging = press.isDragging

                press = null

                if (wasDragging) {
                    handlers.cancel()
                }
            }
        },
    }
}
