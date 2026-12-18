/**
 * Datajack's words, compiled from `messages/<language>.json` into `generated/` (`npm run messages`). Every language
 * loads with the page: the two screens the player meets first, the profiles and the library, read most of the words,
 * so no section waits to load on demand.
 */

import { messagesOf } from '@cyberdeck/stage'
import { computed, type ComputedRef } from 'vue'
import { languages } from './generated/languages'
import type { Messages } from './generated/messageTypes'

export type { Messages }

export const { languages: datajackLanguages, messagesIn, useMessages: useDatajackMessages } = messagesOf<Messages>(languages)

/** One section of Datajack's words, in the current language. */
export function useDatajackSection<Section extends keyof Messages>(section: Section): ComputedRef<Messages[Section]> {
    const messages = useDatajackMessages()

    return computed(() => messages.value[section])
}
