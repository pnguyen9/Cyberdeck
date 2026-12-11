import type { FocusPlace, StoryboardScreen } from '../projects/storyboard/storyboardScreen'

/** The elements of the storyboard the focus goes to or scrolling reaches, once the view has drawn them. */
export interface StoryboardElements {
    board: () => HTMLElement | null
    /** The text editor of the edit open. */
    editor: () => { focus: () => void } | null
    storyLevel: () => { focus: () => void } | null
    element: (elementId: string) => HTMLElement | undefined
}

/** The storyboard as the browser draws it: the focus, scrolling and where elements are, over the view's elements. */
export function createBrowserStoryboardScreen(elements: StoryboardElements): StoryboardScreen {
    return {
        focusBoard: () => elements.board()?.focus(),
        focusEditor: () => elements.editor()?.focus(),
        focusStoryLevel: () => elements.storyLevel()?.focus(),
        scrollToElement: elementId => elements.element(elementId)?.scrollIntoView({ block: 'nearest' }),
        rectOf: elementId => elements.element(elementId)?.getBoundingClientRect(),
        focusPlace: (): FocusPlace => {
            const active = document.activeElement

            if (active !== null && active === elements.board()) {
                return 'board'
            }

            return active instanceof HTMLElement && active.closest('.edit') !== null ? 'editor' : 'elsewhere'
        },
    }
}
