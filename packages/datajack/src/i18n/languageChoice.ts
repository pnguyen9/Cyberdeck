import type { LanguageChoice, LanguageChoiceStore } from '@cyberdeck/stage'
import { ref, watch, type Ref } from 'vue'
import { LANGUAGE_KEY, profileLanguageKey } from '../profiles/profileKeys'

/**
 * The player's language, read from `store` and written back on each change. Each profile has its
 * own. A profile that never chose one takes the device's, which may be a language chosen before
 * profiles had their own. The language of the profile chosen last is also the device's, which the
 * profiles screen speaks.
 */
export function createLanguageChoice(store: LanguageChoiceStore, profileId: () => string | null = () => null): Ref<LanguageChoice> {
    const keyOf = (id: string | null) => id !== null && store.isKept(profileLanguageKey(id)) ? profileLanguageKey(id) : LANGUAGE_KEY
    const choice = ref<LanguageChoice>(store.read(keyOf(profileId())))
    const write = (value: LanguageChoice) => {
        const id = profileId()

        if (id !== null) {
            store.write(profileLanguageKey(id), value)
        }
        store.write(LANGUAGE_KEY, value)
    }

    // A profile chosen keeps its language (the device's, if it had none) and makes it the device's.
    watch(profileId, id => {
        choice.value = store.read(keyOf(id))
        write(choice.value)
    })
    watch(choice, write)
    return choice
}
