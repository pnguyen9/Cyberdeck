import type { MapViewRect, ScrollPosition } from './mapLayout'

/** What the map's scrolling area shows, and how far its content reaches. */
export interface MapScroll extends MapViewRect {
    scrollWidth: number
    scrollHeight: number
}

/** The map as drawn: its scrolling area, its cards and the page's focus. */
export interface MapScreenPort {
    /** Null while the map is not drawn. */
    scroll: () => MapScroll | null
    scrollTo: (position: ScrollPosition, isSmooth: boolean) => void
    /** Focuses a card without scrolling to it. */
    focusCard: (key: string) => void
    /** Scrolls the map just enough to show the card. */
    revealCard: (key: string, isSmooth: boolean) => void
    /** Nothing on the page has the focus, or only the map's screen does. */
    isFocusFree: () => boolean
}

/** The elements a map is drawn in, once the view has drawn them. */
export interface MapScreenElements {
    screen: () => HTMLElement | null
    scroller: () => HTMLElement | null
    card: (key: string) => HTMLElement | undefined
}
