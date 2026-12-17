import type { GalleryScreen } from '../library/useGallery'

/** The gallery's illustration shown, once the view has drawn it, and the element focused on the page. */
export interface GalleryScreenElements {
    shown: () => HTMLElement | null
    focusedElement: () => HTMLElement | null
}

/** The gallery as the browser draws it: the focus moved to the illustration shown, then back to what had it. */
export function createBrowserGalleryScreen(elements: GalleryScreenElements): GalleryScreen {
    let focusBeforeShown: HTMLElement | null = null

    return {
        focusShown() {
            focusBeforeShown = elements.focusedElement()
            elements.shown()?.focus()
        },
        restoreFocus() {
            focusBeforeShown?.focus()
            focusBeforeShown = null
        },
    }
}
