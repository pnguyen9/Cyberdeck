import type { MapScreenPort } from '../map/useMapView'

/** The elements a map is drawn in, once the view has drawn them. */
export interface MapScreenElements {
    screen: () => HTMLElement | null
    scroller: () => HTMLElement | null
    card: (key: string) => HTMLElement | undefined
}

/** The map as the browser draws it, over the view's elements. */
export function createBrowserMapScreen(elements: MapScreenElements): MapScreenPort {
    const behavior = (isSmooth: boolean): ScrollBehavior => isSmooth ? 'smooth' : 'auto'

    return {
        scroll: () => {
            const scroller = elements.scroller()

            return scroller === null
                ? null
                : {
                    left: scroller.scrollLeft,
                    top: scroller.scrollTop,
                    width: scroller.clientWidth,
                    height: scroller.clientHeight,
                    scrollWidth: scroller.scrollWidth,
                    scrollHeight: scroller.scrollHeight,
                }
        },
        scrollTo: (position, isSmooth) => elements.scroller()?.scrollTo({ ...position, behavior: behavior(isSmooth) }),
        focusCard: key => elements.card(key)?.focus({ preventScroll: true }),
        revealCard: (key, isSmooth) =>
            elements.card(key)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: behavior(isSmooth) }),
        isFocusFree: () => {
            const active = document.activeElement

            return active === null || active === document.body || active === elements.screen()
        },
    }
}
