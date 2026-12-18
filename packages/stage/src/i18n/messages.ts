/**
 * Stage's words, compiled from `messages/<language>.json` into `generated/` (`npm run messages`). Every language loads
 * with the page: the player's menu and panels, the settings and the About panel read their words from the first screen
 * on, so no section waits to load on demand.
 */

import type { ComputedRef } from 'vue'
import { useCompiledMessages, type CompiledLanguages } from './compiledMessages'
import * as english from './generated/en/messages'
import * as french from './generated/fr/messages'
import type { Messages } from './generated/messageTypes'
import type { Locale } from './locale'

export type { Messages }

export const stageLanguages: CompiledLanguages<Messages> = { en: english, fr: french }

/** Stage's messages in `locale`'s language, for code outside a component. */
export const messagesIn = (locale: Locale): Messages => stageLanguages[locale].messages

/** Stage's messages in the language the application provides, following it as it changes. */
export const useStageMessages = (): ComputedRef<Messages> => useCompiledMessages(stageLanguages)
