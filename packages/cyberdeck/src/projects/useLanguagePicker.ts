import type { Locale } from '@cyberdeck/stage'
import { computed, ref, watch } from 'vue'
import { languageChoices, languageLabel, languageOfPicked } from '../i18n/languageNames'

export interface LanguagePickerDependencies {
    /** The language taken, as a code; empty for none. */
    code: () => string
    /** The editor's language, which names the languages offered. */
    locale: () => Locale
    /** Takes the language the text names. */
    pick: (code: string) => void
}

/**
 * A field to pick a language: the text typed is kept with the code taken. A language is taken as
 * soon as the text names one. Leaving the field shows the language taken in full, so text naming no
 * language goes back to it.
 */
export function useLanguagePicker(dependencies: LanguagePickerDependencies) {
    const { code, locale, pick } = dependencies
    const choices = computed(() => languageChoices(locale()))
    const typed = ref(languageLabel(code(), locale()))

    // The text follows a code changed from outside, or the editor's language, but not while it names the code already.
    watch([code, locale], ([current]) => {
        if (languageOfPicked(typed.value) !== current) {
            typed.value = languageLabel(current, locale())
        }
    })

    function takeTyped() {
        const picked = languageOfPicked(typed.value)

        if (picked !== null && picked !== code()) {
            pick(picked)
        }
    }

    function settle() {
        typed.value = languageLabel(code(), locale())
    }

    return { choices, typed, takeTyped, settle }
}
