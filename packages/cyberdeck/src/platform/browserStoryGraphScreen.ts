import type { ViewportPoint } from '../projects/useMapViewport'
import type { StoryGraphScreen } from '../projects/useStoryGraph'

/** The elements of the story's map the focus goes to, once the view has drawn them. */
export interface StoryGraphElements {
    viewport: () => HTMLElement | null
    /** The first button of the selected box's panel. */
    panelButton: () => HTMLElement | null
    box: (boxId: string) => SVGElement | undefined
}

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
export const browserStoryGraphPointer = {
    /** Where the pointer is, in the page's pixels. */
    pagePoint(event: MouseEvent): ViewportPoint {
        return { x: event.clientX, y: event.clientY }
    },
    /** The id of the box the pointer is on, null on the map's ground. */
    boxUnder(event: PointerEvent): string | null {
        const boxElement = event.target instanceof Element ? event.target.closest('[data-box]') : null

        return boxElement?.getAttribute('data-box') ?? null
    },
    /** Keeps the pointer's events on the element listening, so the release lands there wherever it ends. */
    capture(event: PointerEvent) {
        const listening = event.currentTarget as Element

        listening.setPointerCapture(event.pointerId)
    },
}
