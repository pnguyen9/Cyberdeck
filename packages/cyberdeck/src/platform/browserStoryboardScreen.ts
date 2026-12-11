import type { FocusPlace, ScreenRect, StoryboardScreen } from '../projects/storyboard/storyboardScreen'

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

/** A drag over the board as the storyboard reads it: the lane, the element and the text carried, from the browser's events. */
export const browserStoryboardDrag = {
    /** The list the pointer is over, from the lane it is in. Null outside every lane. */
    laneUnder(event: DragEvent): number | null {
        const laneElement = event.target instanceof Element ? event.target.closest('[data-lane]') : null

        return laneElement === null ? null : Number(laneElement.getAttribute('data-lane'))
    },
    /** Where the element the event is on stands, for the side of it the pointer is on. */
    rectUnder(event: DragEvent): ScreenRect {
        return (event.currentTarget as HTMLElement).getBoundingClientRect()
    },
    /** What the drag carries for other applications, a move. */
    carry(event: DragEvent, text: string) {
        event.dataTransfer?.setData('text/plain', text)

        if (event.dataTransfer !== null) {
            event.dataTransfer.effectAllowed = 'move'
        }
    },
}
