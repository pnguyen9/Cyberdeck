import type { GalleryScreen, GalleryScreenElements } from '../library/useGallery'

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
