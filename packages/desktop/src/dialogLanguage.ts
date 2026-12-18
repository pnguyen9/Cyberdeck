import { languages } from './i18n/generated/languages/index.js'
import type { Messages } from './i18n/generated/messageTypes.js'

/**
 * The languages of the pages, which the dialogs the shell opens for them speak too: those with a message file in
 * `packages/desktop/messages/`.
 */
export type DialogLanguage = keyof typeof languages

/** The words in the page's language; English for a language the shell does not know. */
export function inDialogLanguage<Words>(words: Readonly<Record<DialogLanguage, Words>>, language: unknown): Words {
    return typeof language === 'string' && Object.hasOwn(words, language)
        ? words[language as DialogLanguage]
        : words.en
}

/** The shell's own words, compiled from its message files, in `language`; English for a language it does not know. */
export function dialogMessages(language: unknown): Messages {
    return inDialogLanguage(languages, language).messages
}
