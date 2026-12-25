/** The elements scrolling sideways as one: the content, and the bar that stays in the window while the content is taller. */
export interface SidewaysScrollElements {
    content: () => HTMLElement | null
    bar: () => HTMLElement | null
}

/** Keeps both at the same place: told which one scrolled, it moves the other. */
export interface SidewaysScroll {
    contentScrolled: () => void
    barScrolled: () => void
}

export type SidewaysScrollFactory = (elements: SidewaysScrollElements) => SidewaysScroll
