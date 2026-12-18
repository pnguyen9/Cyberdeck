/**
 * Stage's words, compiled from `messages/<language>.json` into `generated/` (`npm run messages`). Every language loads
 * with the page: the player's menu and panels, the settings and the About panel read their words from the first screen
 * on, so no section waits to load on demand.
 */

import { messagesOf } from './compiledMessages'
import { languages } from './generated/languages'
import type { Messages } from './generated/messageTypes'

export type { Messages }

export const { languages: stageLanguages, messagesIn, useMessages: useStageMessages } = messagesOf<Messages>(languages)
