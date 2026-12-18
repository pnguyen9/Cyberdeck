/**
 * Cyberdeck's words, compiled from `messages/<language>.json` into `generated/` (`npm run messages`). Every language
 * loads with the page, as every screen of the editor does: see `packages/messages/src/messagePackages.ts`.
 */

import { useCompiledMessages, type CompiledLanguages, type Locale } from '@cyberdeck/stage'
import { computed, type ComputedRef } from 'vue'
import * as english from './generated/en/messages'
import * as french from './generated/fr/messages'
import type { Messages } from './generated/messageTypes'

export type { Messages }

export const cyberdeckLanguages: CompiledLanguages<Messages> = { en: english, fr: french }

/** Cyberdeck's messages in `locale`'s language, for code outside a component. */
export const messagesIn = (locale: Locale): Messages => cyberdeckLanguages[locale].messages

/** The messages of one area (`storyboard`, `cast`…) in the language the editor provides, following it as it changes. */
export function useCyberdeckMessages<Area extends keyof Messages>(area: Area): ComputedRef<Messages[Area]> {
    const messages = useCompiledMessages(cyberdeckLanguages)

    return computed(() => messages.value[area])
}
