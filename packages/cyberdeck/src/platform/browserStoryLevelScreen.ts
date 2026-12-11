import type { StoryLevelScreen } from '../projects/storyboard/useStoryLevel'

/** The elements the story's level is drawn in, once the view has drawn them. */
export interface StoryLevelElements {
    board: () => HTMLElement | null
    card: (documentId: string) => HTMLElement | undefined
}

/** The story's level as the browser draws it, over the view's elements. */
export function createBrowserStoryLevelScreen(elements: StoryLevelElements): StoryLevelScreen {
    return {
        focusBoard: () => elements.board()?.focus(),
        revealCard: documentId => elements.card(documentId)?.scrollIntoView({ block: 'nearest' }),
    }
}
