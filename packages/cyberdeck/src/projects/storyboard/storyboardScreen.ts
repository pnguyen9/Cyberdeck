/** Where an element of the board stands on the screen, in pixels from the top left of the window. */
export interface ScreenRect {
    top: number
    bottom: number
    left: number
    width: number
}

/** Where the keyboard's focus is, as far as the storyboard's commands care. */
export type FocusPlace = 'board' | 'editor' | 'elsewhere'

/**
 * What the storyboard's presenters ask of the screen: moving the keyboard's focus, scrolling to an
 * element, and where elements are laid out. The view answers through its template refs.
 */
export interface StoryboardScreen {
    focusBoard: () => void
    /** The text editor of the edit open. */
    focusEditor: () => void
    /** The story's level, above the chapters, when it is shown. */
    focusStoryLevel: () => void
    scrollToElement: (elementId: string) => void
    /** Undefined when the element is not on the screen. */
    rectOf: (elementId: string) => ScreenRect | undefined
    focusPlace: () => FocusPlace
}
