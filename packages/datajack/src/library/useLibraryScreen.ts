import type { PlayableStory } from '@cyberdeck/core'
import type { SampleIndexEntry } from '@cyberdeck/stage'
import { usePinAsk } from '../profiles/pinAsk'
import type { ProfileLocks } from '../model/profileLocks'
import type { Profile } from '../model/profileStore'
import type { LibraryScreen } from './libraryScreen'
import type { OpenGameMemory } from './openGameMemory'
import { useLibraryGames, type LibraryGamesDependencies } from './useLibraryGames'
import { useLibraryPanel } from './useLibraryPanel'
import { useLibraryPin } from './useLibraryPin'
import { useSampleShelf, type SampleShelfDependencies } from './useSampleShelf'

export interface LibraryScreenDependencies
    extends Omit<LibraryGamesDependencies, 'show' | 'withPin' | 'profileId'>,
    Pick<SampleShelfDependencies, 'loadSample' | 'about'> {
    /** The profile whose library is shown. */
    profile: () => Pick<Profile, 'id' | 'name'>
    /** Whether the profile has a PIN, which it asks for before its saves or progress are erased. */
    locks: Pick<ProfileLocks, 'isLocked'>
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
 * refreshing the games it adds. The PIN dialog is shown while `pinAsked` is not null.
 */
export function useLibraryScreen(dependencies: LibraryScreenDependencies) {
    const { showMap, showGallery, profile, locks, openGames, sampleRecord, screen, locale, messages } = dependencies
    const profileId = () => profile().id
    /** A profile with a PIN asks for it again before its saves or progress are erased, and before its PIN is changed. */
    const { asked, withPin, managePin, pinDone, pinClosed } = usePinAsk(locks)
    const games = useLibraryGames({
        ...dependencies,
        profileId,
        withPin: action => withPin(profile(), 'confirm', action),
        show: (story, view) => {
            if (view === 'map') {
                showMap(story)
            } else {
                showGallery(story)
            }
        },
    })
    const pin = useLibraryPin({
        isLocked: () => locks.isLocked(profileId()),
        managePin: then => managePin(profile(), then),
        tell: games.tell,
    })
    const panel = useLibraryPanel({ games, profileId, openGames, screen, locale, messages })
    const sampleShelf = useSampleShelf({ ...dependencies, profileId, entries: games.entries, record: sampleRecord, refresh: games.refresh })

    return { games, pin, panel, sampleShelf, pinAsked: asked, pinDone, pinClosed }
}
