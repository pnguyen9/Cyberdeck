import type { StoryGraphElements, StoryGraphPointer, StoryGraphScreen } from '../projects/useStoryGraph'

/** The story's map as the browser draws it: where its viewport is, and the focus, over the view's elements. */
export function createBrowserStoryGraphScreen(elements: StoryGraphElements): StoryGraphScreen {
    return {
        viewportPoint: pagePoint => {
            const viewport = elements.viewport()

            if (viewport === null) {
                return null
            }
            const rect = viewport.getBoundingClientRect()

            return { x: pagePoint.x - rect.left, y: pagePoint.y - rect.top }
        },
        focusPanel: () => elements.panelButton()?.focus(),
        focusBox: boxId => elements.box(boxId)?.focus(),
    }
}

/** A pointer on the story's map as the map reads it, from the browser's events. */
export const browserStoryGraphPointer: StoryGraphPointer = {
    pagePoint(event) {
        return { x: event.clientX, y: event.clientY }
    },
    boxUnder(event) {
        const boxElement = event.target instanceof Element ? event.target.closest('[data-box]') : null

        return boxElement?.getAttribute('data-box') ?? null
    },
    capture(event) {
        const listening = event.currentTarget as Element

        listening.setPointerCapture(event.pointerId)
    },
}
