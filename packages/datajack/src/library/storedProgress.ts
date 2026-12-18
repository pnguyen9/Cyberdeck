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
