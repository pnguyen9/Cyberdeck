import { progressWithIds, saveWithIds, type IdChanges, type ProgressData, type SaveData } from '@cyberdeck/core'
import { AUTOSAVE_SLOT, MANUAL_SLOTS, PROGRESS_SLOT } from './saveSlots'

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

/**
 * Changes the node identifiers a game's progress and saves name, once its story changed them: a translation taking
 * the identifiers of its first language's nodes. What names none of them is left as it is.
 */
export async function keepWithIds(store: SaveStore, gameId: string, changes: IdChanges): Promise<void> {
    if (changes.size === 0) {
        return
    }
    const progress = await store.readProgress(gameId)
    const changedProgress = progress === null ? null : progressWithIds(progress, changes)

    if (changedProgress !== null && changedProgress !== progress) {
        await store.writeProgress(gameId, changedProgress)
    }

    for (const slot of [AUTOSAVE_SLOT, ...MANUAL_SLOTS]) {
        const save = await store.read(gameId, slot)
        const changed = save === null ? null : saveWithIds(save, changes)

        if (changed !== null && changed !== save) {
            await store.write(gameId, slot, changed)
        }
    }
}
