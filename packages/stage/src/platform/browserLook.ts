import type { ShowLook } from '../look/appLookState'

/**
 * Gives the page's root element the look's custom properties and its name (`data-look`), and its
 * document's `theme-color` the look's colour.
 */
export function createBrowserShowLook(root: HTMLElement): ShowLook {
    return ({ variables, name, themeColour }) => {
        for (const [property, value] of Object.entries(variables)) {
            root.style.setProperty(property, value)
        }
        root.dataset.look = name
        themeColourMeta(root.ownerDocument).content = themeColour
    }
}

/** The page's `theme-color` meta element, added to its head the first time. */
function themeColourMeta(page: Document): HTMLMetaElement {
    // eslint-disable-next-line no-restricted-properties -- the theme colour is a meta element in the page's head, outside any template
    const found = page.querySelector<HTMLMetaElement>('meta[name="theme-color"]')

    if (found !== null) {
        return found
    }
    const meta = page.createElement('meta')

    meta.name = 'theme-color'
    page.head.append(meta)
    return meta
}
