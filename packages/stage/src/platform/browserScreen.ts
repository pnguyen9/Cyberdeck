import type { FocusedElement } from '../app/focusedElement'
import type { ObserveSize } from '../app/observedSize'
import type { PageKeys } from '../app/pageKeys'

/** The window's keydown events; `beforePage` listens in the capture phase, ahead of the page's own listeners. */
export const browserPageKeys: PageKeys = {
    listen: (press, options) => {
        const capture = options?.beforePage === true

        window.addEventListener('keydown', press, capture)
        return () => window.removeEventListener('keydown', press, capture)
    },
}

/** The document's active element: the body while nothing else has the focus, null when it is not an HTML element (an SVG one, or none). */
export const browserFocusedElement: FocusedElement = () => {
    const active = document.activeElement

    return active instanceof HTMLElement ? active : null
}

/** One `ResizeObserver` per element watched. */
export const browserObserveSize: ObserveSize = (element, onSize) => {
    const observer = new ResizeObserver(([entry]) => {
        if (entry !== undefined) {
            const { width: contentWidth, height: contentHeight } = entry.contentRect

            onSize({ width: element.offsetWidth, height: element.offsetHeight, contentWidth, contentHeight })
        }
    })

    observer.observe(element)
    return () => observer.disconnect()
}
