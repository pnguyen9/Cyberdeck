/** The elements a list rendered, by key. */
export interface RenderedElements<Kept extends Element> {
    get: (key: string) => Kept | undefined
    /** Vue calls the ref with the element when it is rendered and with null when it goes. */
    keep: (key: string, element: unknown) => void
}

/**
 * The elements a list renders, by key, to focus, measure or scroll to one. Each item's function ref
 * passes its element to `keep`. `kind` is the kind of element kept, HTML elements unless told: an
 * SVG drawing keeps SVG elements.
 */
export function renderedElements(): RenderedElements<HTMLElement>
export function renderedElements<Kept extends Element>(kind: abstract new () => Kept): RenderedElements<Kept>
export function renderedElements(kind: abstract new () => Element = HTMLElement): RenderedElements<Element> {
    const elements = new Map<string, Element>()

    return {
        get: key => elements.get(key),
        keep: (key, element) => {
            if (element instanceof kind) {
                elements.set(key, element)
            } else {
                elements.delete(key)
            }
        },
    }
}
