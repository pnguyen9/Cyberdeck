import { languageNameOrCode, languagesOf, type ProjectDocument } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'

export type StoryLanguageMessages = Pick<Messages['settings'], 'storyLanguageUntilNewGame' | 'storyLanguageUntilNewGameOrSave'>

/**
 * What the interface's language menu says under it while a game of several languages plays: the menus follow it at once,
 * the story keeps the language it plays in. In game mode, where nothing is loaded, until a new game; otherwise until a new
 * game or a save loaded. Null for a game in one language, which the menu cannot change.
 */
export function storyLanguageNote(
    project: ProjectDocument,
    isGameMode: boolean,
    locale: string,
    messages: StoryLanguageMessages,
): string | null {
    if (languagesOf(project).length <= 1) {
        return null
    }
    const language = languageNameOrCode(project.locale, locale)

    return isGameMode ? messages.storyLanguageUntilNewGame({ language }) : messages.storyLanguageUntilNewGameOrSave({ language })
}
