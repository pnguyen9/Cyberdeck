/**
 * Cyberdeck's words, compiled from `messages/<language>.json` into `generated/` (`npm run messages`). Every language
 * loads with the page, as every screen of the editor does: see `packages/messages/src/messagePackages.ts`.
 *
 * This module reads stage through its `compiledMessages` subpath, so that the scripts building the samples in Node
 * read the words without loading stage's components and styles; `useCyberdeckMessages.ts` holds the composable.
 */

import { messagesOf } from '@cyberdeck/stage/compiledMessages'
import { LOCALES, type Locale } from '@cyberdeck/stage/locales'
import { languages } from './generated/languages'
import type { Messages } from './generated/messageTypes'

export type { Messages }

export const { languages: cyberdeckLanguages, messagesIn, useMessages } = messagesOf<Messages>(languages)

/** A value made for each language of the editor, by its code. */
export function inEveryLanguage<Value>(make: (locale: Locale) => Value): Readonly<Record<Locale, Value>> {
    return Object.fromEntries(LOCALES.map(locale => [locale, make(locale)])) as Record<Locale, Value>
}
