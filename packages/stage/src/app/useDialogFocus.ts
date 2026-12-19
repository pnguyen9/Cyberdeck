import { nextTick, onBeforeUnmount, onMounted } from 'vue'
import type { KeyUse } from '../input/keyUse'
import { useFocusedElement } from './focusedElement'

/**
 * Keyboard focus for a panel shown over the story.
 * - On mount, focus moves into the panel, to whatever `initialTarget` returns once the panel has
 *   rendered.
 * - On unmount, focus goes back to the element that had it before, so that closing a panel leaves
 *   the player where they were. That element is focused once the screen has settled, since an
 *   element hidden while the panel was open is shown again by then.
 *
 * Only a focus reached by keyboard comes back. After a click on the Log button, Space must go on
 * reading the story, not open the log again.
 */
export function useDialogFocus(initialTarget: () => HTMLElement | null | undefined): void {
    const focusedElement = useFocusedElement()
    let previousFocus: HTMLElement | null = null

    onMounted(async () => {
        const active = focusedElement()

        previousFocus = active?.matches(':focus-visible') === true ? active : null
        await nextTick()
        initialTarget()?.focus({ preventScroll: true })
    })

    onBeforeUnmount(() => {
        const restored = previousFocus

        void nextTick(() => {
            if (restored?.isConnected === true) {
                restored.focus({ preventScroll: true })
            }
        })
    })
}

/** Keys that move through a panel's content: a line, a screen, or to either end. */
export const SCROLLING_KEYS: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'])

/**
 * Keeps the scrolling keys pressed in a panel for the panel, scrolling it: a player who gave one of
 * them to an action (the log, going back) does not also have it done to the story behind.
 */
export function scrollingKeyUse(code: string): KeyUse {
    return SCROLLING_KEYS.has(code) ? 'contained' : 'unused'
}

/**
 * Focuses an element of a list and scrolls the list just enough to show it. With `focusVisible`, the element shows
 * its focus whatever the last input was, the mouse included.
 */
export function focusAndReveal(element: HTMLElement | undefined, options: FocusOptions = {}): void {
    element?.focus(options)
    element?.scrollIntoView({ block: 'nearest' })
}

/** How the focus moves along a list: see `steppedIndex`. */
export interface FocusStep {
    step: number
    enteringIndex: number
    wraps: boolean
}

/**
 * The index the focus moves to, `step` elements along a list of `count` from `focusedIndex`. With none
 * of them focused (-1), the focus enters the list on `enteringIndex`. With `wraps`, past one end, the
 * focus goes on from the other. Otherwise it stays at the end.
 */
export function steppedIndex(count: number, focusedIndex: number, move: FocusStep): number {
    const { step, enteringIndex, wraps } = move
    const wantedIndex = focusedIndex === -1 ? enteringIndex : focusedIndex + step

    return wraps ? (wantedIndex + count) % count : Math.min(Math.max(wantedIndex, 0), count - 1)
}

/**
 * Moves the keyboard focus along a list, such as the arrow keys through a menu's options or a log's
 * lines, from `focused`, the element that has it, as `steppedIndex` says.
 */
export function stepFocus(elements: readonly HTMLElement[], focused: HTMLElement | null, move: FocusStep): void {
    if (elements.length === 0) {
        return
    }
    focusAndReveal(elements[steppedIndex(elements.length, elements.findIndex(element => element === focused), move)])
}
