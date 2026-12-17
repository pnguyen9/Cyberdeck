import { readStoredJson, readStoredText, writeStoredJson } from './storedValues'
import { parseAppLook, type AppLook } from '../look/appLook'

/** The look chosen, and the last look the person made their own, to come back to after trying a preset. */
export interface KeptLook {
    look: AppLook
    custom: AppLook | null
}

/**
 * A look kept in a `Storage` (`localStorage`) under one key, with the last custom look. Unreadable
 * or unwritable storage keeps the default.
 */
export function createAppLookStore(storage: () => Storage, key: string) {
    return {
        /** Whether a look is kept under the key, readable or not. */
        isKept: (): boolean => readStoredText(storage, key) !== null,
        read(): KeptLook {
            const stored = readStoredJson(storage, key)
            const custom =
                typeof stored === 'object' && stored !== null && 'custom' in stored && typeof stored.custom === 'object' && stored.custom !== null
                    ? parseAppLook(stored.custom)
                    : null

            return { look: parseAppLook(stored), custom }
        },
        write({ look, custom }: KeptLook): boolean {
            return writeStoredJson(storage, key, custom === null ? look : { ...look, custom })
        },
    }
}
