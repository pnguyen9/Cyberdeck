import { parseProgress, parseSave } from '@cyberdeck/core'
import { PROGRESS_SLOT } from '../shared/saveSlots'
import { slotsErased, type SaveStore } from '../shared/saveStore'
import { readStoredJson, removeStored, removeStoredStartingWith, writeStoredJson } from './storedValues'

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
            slotsErased(erased).forEach(slot => removeStored(getStorage, keyOf(gameId, slot)))
            return Promise.resolve()
        },
        eraseAll: () => {
            removeStoredStartingWith(getStorage, keyPrefix)
            return Promise.resolve()
        },
    }
}
