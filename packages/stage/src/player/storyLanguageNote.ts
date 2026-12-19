import { languageNameOrCode, languagesOf, type ProjectDocument } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'

export type StoryLanguageMessages = Pick<Messages['settings'], 'storyLanguageUntilNewGame'>

/**
 * What the interface's language menu says under it while a game of several languages plays: the menus follow it at once,
 * the story keeps the language it plays in until a new game. Null for a game in one language, which the menu cannot change.
 */
export function storyLanguageNote(project: ProjectDocument, locale: string, messages: StoryLanguageMessages): string | null {
    if (languagesOf(project).length <= 1) {
        return null
    }
    return messages.storyLanguageUntilNewGame({ language: languageNameOrCode(project.locale, locale) })
}
