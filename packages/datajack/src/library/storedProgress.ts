import { emptyProgressOf, type ProgressData } from '@cyberdeck/core'
import type { SaveStore } from '@cyberdeck/stage'
import type { LibraryEntry } from '../model/gameLibrary'

/**
 * The profile's progress of a game as its store keeps it, empty while the game has none. Null when
 * the store could not read it: anything written then would replace what the profile had reached.
 */
export async function storedProgress(saveStore: Pick<SaveStore, 'readProgress'>, entry: Pick<LibraryEntry, 'id' | 'name'>): Promise<ProgressData | null> {
    try {
        return await saveStore.readProgress(entry.id) ?? emptyProgressOf({ id: entry.id, name: entry.name })
    } catch {
        return null
    }
}

/** The language a new game plays in, written into the game's progress as the store keeps it, or what kept it from being written. */
export async function keepLanguage(
    saveStore: Pick<SaveStore, 'readProgress' | 'writeProgress'>,
    entry: Pick<LibraryEntry, 'id' | 'name'>,
    language: string,
): Promise<ProgressData | 'progressNotRead' | 'progressNotWritten'> {
    const stored = await storedProgress(saveStore, entry)

    if (stored === null) {
        return 'progressNotRead'
    }
    const progress = { ...stored, language }

    return await saveStore.writeProgress(entry.id, progress).catch(() => false) ? progress : 'progressNotWritten'
}
