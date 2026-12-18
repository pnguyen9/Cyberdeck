import { computed, inject, provide, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { isOneOf } from '@cyberdeck/core'

/** The languages Cyberdeck and Datajack are written in. Another is one more message file, `messages/<language>.json`, per package. */
export const LOCALES = ['en', 'fr'] as const
export type Locale = typeof LOCALES[number]

/** A language chosen, or the system's. */
export type LanguageChoice = Locale | 'system'

export function isLocale(value: unknown): value is Locale {
    return isOneOf(LOCALES, value)
}

/** One of ours for a language tag, such as `fr` for `fr-CA`. Null for one we do not speak. */
export function localeOf(tag: string | null | undefined): Locale | null {
    const language = tag?.toLowerCase().split(/[-_]/)[0]

    return isLocale(language) ? language : null
}

/** The language a game is written in, English when it is one we do not speak. */
export function storyLocale(project: { locale: string }): Locale {
    return localeOf(project.locale) ?? 'en'
}

/** The first of the system's languages (`SystemFacts.languages`) we speak. English otherwise. */
export function systemLocale(languages: readonly string[]): Locale {
    for (const language of languages) {
        const locale = localeOf(language)

        if (locale !== null) {
            return locale
        }
    }
    return 'en'
}

/** The language chosen, or the first of the system's `languages` we speak. */
export function localeOfChoice(choice: LanguageChoice, languages: () => readonly string[]): Locale {
    return choice === 'system' ? systemLocale(languages()) : choice
}

/** Where language choices are kept, each under its key: `createStorageLanguageChoices` in the browser. */
export interface LanguageChoiceStore {
    /** Whether something is kept under the key, a language or not. */
    isKept: (key: string) => boolean
    /** The choice kept under the key: the system's when missing or unreadable. */
    read: (key: string) => LanguageChoice
    /** Keeps the choice under the key. When the storage refuses, the choice holds until the page is closed. */
    write: (key: string, choice: LanguageChoice) => void
}

const LOCALE: InjectionKey<Readonly<Ref<Locale>>> = Symbol('locale')

/** The language of the screens below: the application's, given once at its root. */
export function provideLocale(locale: Readonly<Ref<Locale>>) {
    provide(LOCALE, locale)
}

/** The language the root provides. English outside an application. */
export function useLocale(): Readonly<Ref<Locale>> {
    return inject(LOCALE, () => ref<Locale>('en'), true)
}

/**
 * The messages of a component, in the language of the screens: each table is an object of the same
 * shape, texts and functions of what they say, which TypeScript holds every language to.
 */
export function useMessages<Messages>(tables: Readonly<Record<Locale, Messages>>): ComputedRef<Messages> {
    const locale = useLocale()

    return computed(() => tables[locale.value])
}
