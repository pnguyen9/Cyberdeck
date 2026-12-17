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

/** The elements of the storyboard the focus goes to or scrolling reaches, once the view has drawn them. */
export interface StoryboardElements {
    board: () => HTMLElement | null
    /** The text editor of the edit open. */
    editor: () => { focus: () => void } | null
    storyLevel: () => { focus: () => void } | null
    element: (elementId: string) => HTMLElement | undefined
}

/** Makes the storyboard's screen over the view's elements. */
export type StoryboardScreenFactory = (elements: StoryboardElements) => StoryboardScreen

/** A drag over the board as the storyboard reads it: the lane, the element and the text carried, from the view's events. */
export interface StoryboardDrag {
    /** The list the pointer is over, from the lane it is in. Null outside every lane. */
    laneUnder: (event: DragEvent) => number | null
    /** Where the element the event is on stands, for the side of it the pointer is on. */
    rectUnder: (event: DragEvent) => ScreenRect
    /** What the drag carries for other applications, a move. */
    carry: (event: DragEvent, text: string) => void
}
