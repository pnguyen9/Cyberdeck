import type { ProgressData, SaveData } from '@cyberdeck/core'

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
