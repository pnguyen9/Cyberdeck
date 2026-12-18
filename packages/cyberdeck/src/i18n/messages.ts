/**
 * Cyberdeck's words, compiled from `messages/<language>.json` into `generated/` (`npm run messages`). Every language
 * loads with the page, as every screen of the editor does: see `packages/messages/src/messagePackages.ts`.
 *
 * This module imports only types from stage, so that the scripts building the samples in Node can read the words
 * without loading stage's components and styles; `useCyberdeckMessages.ts` holds the composable.
 */

import type { CompiledLanguages, Locale } from '@cyberdeck/stage'
import * as english from './generated/en/messages'
import * as french from './generated/fr/messages'
import type { Messages } from './generated/messageTypes'

export type { Messages }

export const cyberdeckLanguages: CompiledLanguages<Messages> = { en: english, fr: french }

/** Cyberdeck's messages in `locale`'s language, for code outside a component. */
export const messagesIn = (locale: Locale): Messages => cyberdeckLanguages[locale].messages
