import { parseProgress, parseSave, type ProgressData, type SaveData } from '@cyberdeck/core'
import { readStoredJson, writeStoredJson } from './storedValues'

/** `auto` is written at every page and choice. The others only when the player asks. */
export const AUTOSAVE_SLOT = 'auto'
/** Where the progress of a game sits beside its saves: the map, endings and pages read. */
export const PROGRESS_SLOT = 'progress'
export const MANUAL_SLOTS = ['1', '2', '3', '4', '5', '6'] as const

/** Where the saves of a profile are kept: files on the desktop, the browser's storage on the web. */
export interface SaveStore {
    /** Null when there is no save, or none that can be read. */
    read: (gameId: string, slot: string) => Promise<SaveData | null>
    /** False when the save could not be written: storage full or refused, disk error. */
    write: (gameId: string, slot: string, save: SaveData) => Promise<boolean>
    readProgress: (gameId: string) => Promise<ProgressData | null>
    writeProgress: (gameId: string, progress: ProgressData) => Promise<boolean>
    /** Erases every save and the progress of every game, those of games no longer installed included. */
    eraseAll: () => Promise<void>
    /** Erases one game's saves, autosave included, or its progress, or both: the game itself stays. */
    eraseGame: (gameId: string, erased: ErasedData) => Promise<void>
}

/** What erasing a game's data takes: its saves, its progress (endings, map, gallery, read pages, lasting values). */
export interface ErasedData {
    saves: boolean
    progress: boolean
}

/** The slots erasing a game's saves or its progress empties. */
export function slotsErased(erased: ErasedData): string[] {
    return [...(erased.saves ? [AUTOSAVE_SLOT, ...MANUAL_SLOTS] : []), ...(erased.progress ? [PROGRESS_SLOT] : [])]
}

/** The keys of a `Storage` starting with the prefix. */
export function storageKeysStartingWith(storage: Pick<Storage, 'key' | 'length'>, prefix: string): string[] {
    return Array.from({ length: storage.length }, (_, index) => storage.key(index))
        .filter((key): key is string => key?.startsWith(prefix) ?? false)
}

/**
 * Keeps saves in a `Storage` (`localStorage` in the browser), under keys starting with `keyPrefix`.
 * Each write replaces one key as a whole, so an interrupted write never leaves half a save. Storage
 * can be missing or refuse access: reads then find nothing and writes report failure, without
 * breaking the game.
 */
export function createStorageSaveStore(
    getStorage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>,
    keyPrefix: string,
): SaveStore {
    const keyOf = (gameId: string, slot: string) => `${keyPrefix}${gameId}:${slot}`
    const readJson = (gameId: string, slot: string) => readStoredJson(getStorage, keyOf(gameId, slot))
    const writeJson = (gameId: string, slot: string, value: unknown) => writeStoredJson(getStorage, keyOf(gameId, slot), value)

    return {
        read: (gameId, slot) => Promise.resolve(parseSave(readJson(gameId, slot))),
        write: (gameId, slot, save) => Promise.resolve(writeJson(gameId, slot, save)),
        readProgress: gameId => Promise.resolve(parseProgress(readJson(gameId, PROGRESS_SLOT))),
        writeProgress: (gameId, progress) => Promise.resolve(writeJson(gameId, PROGRESS_SLOT, progress)),
        eraseGame: (gameId, erased) => {
            try {
                slotsErased(erased).forEach(slot => getStorage().removeItem(keyOf(gameId, slot)))
            } catch {
                // Storage refused: there is nothing it lets us erase.
            }
            return Promise.resolve()
        },
        eraseAll: () => {
            try {
                const storage = getStorage()

                storageKeysStartingWith(storage, keyPrefix).forEach(key => storage.removeItem(key))
            } catch {
                // Storage refused: there is nothing it lets us erase.
            }
            return Promise.resolve()
        },
    }
}
