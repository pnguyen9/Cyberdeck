import type { StoryLevelElements, StoryLevelScreen } from '../projects/storyboard/useStoryLevel'

/** The story's level as the browser draws it, over the view's elements. */
export function createBrowserStoryLevelScreen(elements: StoryLevelElements): StoryLevelScreen {
    return {
        focusBoard: () => elements.board()?.focus(),
        revealCard: documentId => elements.card(documentId)?.scrollIntoView({ block: 'nearest' }),
    }
}
