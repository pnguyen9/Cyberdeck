import type { FocusPlace, StoryboardDrag, StoryboardElements, StoryboardScreen } from '../projects/storyboard/storyboardScreen'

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
export const browserStoryboardDrag: StoryboardDrag = {
    laneUnder(event) {
        const laneElement = event.target instanceof Element ? event.target.closest('[data-lane]') : null

        return laneElement === null ? null : Number(laneElement.getAttribute('data-lane'))
    },
    rectUnder(event) {
        return (event.currentTarget as HTMLElement).getBoundingClientRect()
    },
    carry(event, text) {
        event.dataTransfer?.setData('text/plain', text)

        if (event.dataTransfer !== null) {
            event.dataTransfer.effectAllowed = 'move'
        }
    },
}
