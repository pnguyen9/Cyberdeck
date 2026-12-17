import type { PlayableStory } from '@cyberdeck/core'
import type { SampleIndexEntry } from '@cyberdeck/stage'
import type { LibraryScreen } from './libraryScreen'
import type { OpenGameMemory } from './openGameMemory'
import { useLibraryGames, type LibraryGamesDependencies } from './useLibraryGames'
import { useLibraryPanel } from './useLibraryPanel'
import { useLibraryPin, type LibraryPinDependencies } from './useLibraryPin'
import { useSampleShelf, type SampleShelfDependencies } from './useSampleShelf'

export interface LibraryScreenDependencies
    extends Omit<LibraryGamesDependencies, 'show'>,
    Pick<LibraryPinDependencies, 'isLocked' | 'managePin'>,
    Pick<SampleShelfDependencies, 'loadSample' | 'about'> {
    /** A game opened on its map. */
    showMap: (story: PlayableStory) => void
    /** A game opened on its gallery of illustrations. */
    showGallery: (story: PlayableStory) => void
    /** The game unfolded in each profile's library, kept while Datajack runs. */
    openGames: OpenGameMemory
    samples: readonly SampleIndexEntry[]
    /** What the shelf installed in each profile's library. */
    sampleRecord: SampleShelfDependencies['record']
    screen: LibraryScreen
}

/**
 * The library screen's presenters, each given the others it works with: the games, the PIN button
 * telling in the games' status line, the panel over the games' cards, and the shelf of samples
 * refreshing the games it adds.
 */
export function useLibraryScreen(dependencies: LibraryScreenDependencies) {
    const { showMap, showGallery, isLocked, managePin, profileId, openGames, sampleRecord, screen } = dependencies
    const games = useLibraryGames({
        ...dependencies,
        show: (story, view) => {
            if (view === 'map') {
                showMap(story)
            } else {
                showGallery(story)
            }
        },
    })
    const pin = useLibraryPin({ isLocked, managePin, tell: games.tell })
    const panel = useLibraryPanel({ games, profileId, openGames, screen })
    const sampleShelf = useSampleShelf({ ...dependencies, entries: games.entries, record: sampleRecord, refresh: games.refresh })

    return { games, pin, panel, sampleShelf }
}
