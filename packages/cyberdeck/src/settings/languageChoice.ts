import { readLanguageChoice, writeLanguageChoice, type LanguageChoice } from '@cyberdeck/stage'
import { provide, ref, watch, type InjectionKey, type Ref } from 'vue'
import { injectProvided, INSIDE_APP } from '../provided'

const STORAGE_KEY = 'cyberdeck:language'

/** The language the author chose for Cyberdeck, or the system's. Kept in a `Storage` (`localStorage`). */
export function createLanguageChoice(getStorage: () => Storage): Ref<LanguageChoice> {
    const choice = ref<LanguageChoice>(readLanguageChoice(getStorage, STORAGE_KEY))

    watch(choice, value => writeLanguageChoice(getStorage, STORAGE_KEY, value))
    return choice
}

const LANGUAGE_CHOICE: InjectionKey<Ref<LanguageChoice>> = Symbol('language choice')

export function provideLanguageChoice(choice: Ref<LanguageChoice>): void {
    provide(LANGUAGE_CHOICE, choice)
}

export function useLanguageChoice(): Ref<LanguageChoice> {
    return injectProvided(LANGUAGE_CHOICE, 'language choice', INSIDE_APP)
}
