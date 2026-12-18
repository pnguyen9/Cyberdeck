/**
 * Datajack's words, compiled from `messages/<language>.json` into `generated/` (`npm run messages`). Every language
 * loads with the page: the two screens the player meets first, the profiles and the library, read most of the words,
 * so no section waits to load on demand.
 */

import { messagesOf } from '@cyberdeck/stage'
import { languages } from './generated/languages'
import type { Messages } from './generated/messageTypes'

export type { Messages }

export const { languages: datajackLanguages, messagesIn, useMessages: useDatajackMessages } = messagesOf<Messages>(languages)
