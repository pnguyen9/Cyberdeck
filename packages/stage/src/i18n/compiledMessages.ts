import { computed, type ComputedRef, type Ref } from 'vue'
import { useLocale, type Locale } from './locale'

/**
 * A language's module as `npm run messages` writes it in a package (`src/i18n/generated/<language>/messages.ts`):
 * the messages that load with the language. Its `sectionLoaders`, for the sections a package loads on demand, are
 * read where a screen needs them.
 */
export interface CompiledLanguage<Shared> {
    readonly messages: Shared
}

/** A package's compiled language modules, one per language the applications speak. */
export type CompiledLanguages<Shared> = Readonly<Record<Locale, CompiledLanguage<Shared>>>

/**
 * A package's messages in the language of `locale`, following it as it changes. A screen leaves out `locale` to speak
 * the language its application provides (`provideLocale`); a composition root passes the one it is choosing.
 */
export function useCompiledMessages<Shared>(languages: CompiledLanguages<Shared>, locale: Readonly<Ref<Locale>> = useLocale()): ComputedRef<Shared> {
    return computed(() => languages[locale.value].messages)
}
