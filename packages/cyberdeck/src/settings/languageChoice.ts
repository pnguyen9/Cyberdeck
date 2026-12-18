import { injectProvided, INSIDE_APP, type LanguageChoice, type LanguageChoiceStore } from '@cyberdeck/stage'
import { provide, readonly, ref, type InjectionKey, type Ref } from 'vue'

const STORAGE_KEY = 'cyberdeck:language'

/** The language the author chose for Cyberdeck, or the system's, which changes through `choose` alone. */
export interface LanguageChoiceSetting {
    readonly choice: Readonly<Ref<LanguageChoice>>
    /** Takes the language and keeps it in the store. */
    choose: (choice: LanguageChoice) => void
}

/** The language chosen, read from `store` and kept there as it changes. */
export function createLanguageChoice(store: LanguageChoiceStore): LanguageChoiceSetting {
    const choice = ref<LanguageChoice>(store.read(STORAGE_KEY))

    return {
        choice: readonly(choice),
        choose: (language) => {
            choice.value = language
            store.write(STORAGE_KEY, language)
        },
    }
}

const LANGUAGE_CHOICE: InjectionKey<LanguageChoiceSetting> = Symbol('language choice')

export function provideLanguageChoice(setting: LanguageChoiceSetting): void {
    provide(LANGUAGE_CHOICE, setting)
}

export function useLanguageChoice(): LanguageChoiceSetting {
    return injectProvided(LANGUAGE_CHOICE, 'language choice', INSIDE_APP)
}
