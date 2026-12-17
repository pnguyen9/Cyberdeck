import type { KeyboardLayout } from '../input/keyboardLayout'
import { parsePlayerSettings, type PlayerSettings } from '../settings/playerSettings'
import { readStoredJson, readStoredText, removeStored, writeStoredJson } from './storedValues'

/**
 * Settings kept in a `Storage` (`localStorage`) under one key. Unreadable or unwritable storage keeps
 * the defaults. The default inputs suit the player's keyboard, as `layout` tells it when read.
 */
export function createStorageSettingsStore(storage: () => Storage, key: string, layout: () => KeyboardLayout | null) {
    return {
        read(): PlayerSettings {
            return parsePlayerSettings(readStoredJson(storage, key), layout())
        },
        write(settings: PlayerSettings): boolean {
            return writeStoredJson(storage, key, settings)
        },
        /** Whether settings were written here: a game without its own uses the profile's. */
        has(): boolean {
            return readStoredText(storage, key) !== null
        },
        remove() {
            removeStored(storage, key)
        },
    }
}
