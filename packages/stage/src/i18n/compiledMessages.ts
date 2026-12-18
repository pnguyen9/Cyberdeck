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

/** A package's compiled language modules, one per language the applications speak: its `generated/languages`. */
export type CompiledLanguages<Shared> = Readonly<Record<Locale, CompiledLanguage<Shared>>>

/** A package's messages, read in a language. */
export interface PackageMessages<Shared> {
    readonly languages: CompiledLanguages<Shared>
    /** The messages in `locale`'s language, for code outside a component. */
    readonly messagesIn: (locale: Locale) => Shared
    /**
     * The messages in the language of `locale`, following it as it changes. A screen leaves out `locale` to speak the
     * language its application provides (`provideLocale`); a composition root passes the one it is choosing.
     */
    readonly useMessages: (locale?: Readonly<Ref<Locale>>) => ComputedRef<Shared>
}

/** How a package reads its compiled `languages`, each language's module by its code, in the language wanted. */
export function messagesOf<Shared>(languages: CompiledLanguages<Shared>): PackageMessages<Shared> {
    return {
        languages,
        messagesIn: locale => languages[locale].messages,
        useMessages: (locale = useLocale()) => computed(() => languages[locale.value].messages),
    }
}
