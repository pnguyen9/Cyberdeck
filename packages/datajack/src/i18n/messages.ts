/**
 * Datajack's words, compiled from `messages/<language>.json` into `generated/` (`npm run messages`). Every language
 * loads with the page: the two screens the player meets first, the profiles and the library, read most of the words,
 * so no section waits to load on demand.
 */

import { useCompiledMessages, type CompiledLanguages, type Locale } from '@cyberdeck/stage'
import type { ComputedRef } from 'vue'
import * as english from './generated/en/messages'
import * as french from './generated/fr/messages'
import type { Messages } from './generated/messageTypes'

export type { Messages }

export const datajackLanguages: CompiledLanguages<Messages> = { en: english, fr: french }

/** Datajack's messages in `locale`'s language, for code outside a component. */
export const messagesIn = (locale: Locale): Messages => datajackLanguages[locale].messages

/** Datajack's messages in the language the application provides, following it as it changes. */
export const useDatajackMessages = (): ComputedRef<Messages> => useCompiledMessages(datajackLanguages)
