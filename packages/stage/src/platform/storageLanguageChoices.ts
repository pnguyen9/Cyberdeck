import { isLocale, type LanguageChoiceStore } from '../i18n/locale'
import { readStoredText, writeStoredText } from './storedValues'

/** Language choices kept in a `Storage` (`localStorage`), one per key. */
export function createStorageLanguageChoices(getStorage: () => Storage): LanguageChoiceStore {
    return {
        isKept: key => readStoredText(getStorage, key) !== null,
        read: key => {
            const stored = readStoredText(getStorage, key)

            return isLocale(stored) ? stored : 'system'
        },
        write: (key, choice) => {
            writeStoredText(getStorage, key, choice)
        },
    }
}
