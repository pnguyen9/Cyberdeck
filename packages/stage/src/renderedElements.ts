/**
 * The elements a list renders, by key, to focus, measure or scroll to one. Each item's function ref
 * passes its element to `keep`.
 */
export function renderedElements() {
    const elements = new Map<string, HTMLElement>()

    return {
        get: (key: string): HTMLElement | undefined => elements.get(key),
        /** Vue calls the ref with the element when it is rendered and with null when it goes. */
        keep: (key: string, element: unknown): void => {
            if (element instanceof HTMLElement) {
                elements.set(key, element)
            } else {
                elements.delete(key)
            }
        },
    }
}
