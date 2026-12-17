import { readStoredJson, readStoredText, writeStoredJson } from './storedValues'
import { parseAppLook } from '../look/appLook'
import type { AppLookStore } from '../look/appLookState'

/**
 * A look kept in a `Storage` (`localStorage`) under one key, with the last custom look. Unreadable
 * or unwritable storage keeps the default.
 */
export function createAppLookStore(storage: () => Storage, key: string): AppLookStore {
    return {
        isKept: () => readStoredText(storage, key) !== null,
        read() {
            const stored = readStoredJson(storage, key)
            const custom =
                typeof stored === 'object' && stored !== null && 'custom' in stored && typeof stored.custom === 'object' && stored.custom !== null
                    ? parseAppLook(stored.custom)
                    : null

            return { look: parseAppLook(stored), custom }
        },
        write({ look, custom }) {
            return writeStoredJson(storage, key, custom === null ? look : { ...look, custom })
        },
    }
}
