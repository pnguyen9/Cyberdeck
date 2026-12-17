import { injectProvided, INSIDE_APP, type LanguageChoice, type LanguageChoiceStore } from '@cyberdeck/stage'
import { provide, ref, watch, type InjectionKey, type Ref } from 'vue'

const STORAGE_KEY = 'cyberdeck:language'

/** The language the author chose for Cyberdeck, or the system's, kept in `store`. */
export function createLanguageChoice(store: LanguageChoiceStore): Ref<LanguageChoice> {
    const choice = ref<LanguageChoice>(store.read(STORAGE_KEY))

    watch(choice, value => store.write(STORAGE_KEY, value))
    return choice
}

const LANGUAGE_CHOICE: InjectionKey<Ref<LanguageChoice>> = Symbol('language choice')

export function provideLanguageChoice(choice: Ref<LanguageChoice>): void {
    provide(LANGUAGE_CHOICE, choice)
}

export function useLanguageChoice(): Ref<LanguageChoice> {
    return injectProvided(LANGUAGE_CHOICE, 'language choice', INSIDE_APP)
}
