import type { PlayableStory } from '@cyberdeck/core'
import type { SampleIndexEntry } from '@cyberdeck/stage'
import { usePinAsk } from '../profiles/pinAsk'
import type { GamesFolder, TakenFilesRecord } from '../model/folderGames'
import type { GameLibrary } from '../model/gameLibrary'
import type { ProfileLocks } from '../model/profileLocks'
import type { Profile } from '../model/profileStore'
import type { LibraryScreen } from './libraryScreen'
import type { OpenGameMemory } from './openGameMemory'
import { useGamesFolder } from './useGamesFolder'
import { useLibraryFiles, type LibraryFilesDependencies } from './useLibraryFiles'
import { useLibraryGames, type LibraryGamesDependencies } from './useLibraryGames'
import { useLibraryPanel } from './useLibraryPanel'
import { useLibraryPin } from './useLibraryPin'
import { useLibraryQuestions } from './useLibraryQuestions'
import { useLibraryStatus, type LibraryStatusDependencies } from './useLibraryStatus'
import { useSampleShelf, type SampleShelfDependencies } from './useSampleShelf'

export interface LibraryScreenDependencies
    extends Pick<LibraryGamesDependencies, 'saveStore' | 'locale' | 'play' | 'ownSettings'>,
    LibraryStatusDependencies,
    Pick<LibraryFilesDependencies, 'files' | 'scheduler'>,
    Pick<SampleShelfDependencies, 'loadSample' | 'about'> {
    library: () => Pick<GameLibrary, 'list' | 'install' | 'open' | 'remove' | 'removeAll'>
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
    /** The games folders the desktop player installs from, and what each profile took from them. Null in a browser. */
    gamesFolder: { folder: GamesFolder; record: TakenFilesRecord } | null
}

/**
 * The library screen's presenters, each given the others it works with: the status line the others
 * report in, the questions asked before what cannot be undone, the games, the files taken in and
 * given out, the games folders of the desktop player, the PIN button telling in the status line, the
 * panel over the games' cards, and the shelf of samples refreshing the games it adds. The PIN dialog
 * is shown while `pinAsked` is not null. The library opens only once the profile's PIN was entered,
 * so a locked profile installs nothing from the games folders before.
 */
export function useLibraryScreen(dependencies: LibraryScreenDependencies) {
    const { showMap, showGallery, profile, locks, openGames, sampleRecord, screen, locale, messages, gamesFolder } = dependencies
    const profileId = () => profile().id
    /** A profile with a PIN asks for it again before its saves or progress are erased, and before its PIN is changed. */
    const { asked, withPin, managePin, pinDone, pinClosed } = usePinAsk(locks)
    const status = useLibraryStatus(dependencies)
    const questions = useLibraryQuestions()
    const games = useLibraryGames({
        ...dependencies,
        profileId,
        status,
        questions,
        withPin: action => withPin(profile(), 'confirm', action),
        removed: entry => {
            folderGames?.gameRemoved(entry)
        },
        show: (story, view) => {
            if (view === 'map') {
                showMap(story)
            } else {
                showGallery(story)
            }
        },
    })
    const { entries, progressFollowed, refresh, play } = games
    const files = useLibraryFiles({ ...dependencies, profileId, entries, progressByGame: progressFollowed, refresh, play, status })
    const folderGames = gamesFolder === null
        ? null
        : useGamesFolder({ ...dependencies, ...gamesFolder, profileId, entries, isLoaded: games.isLoaded, refresh, status })
    const pin = useLibraryPin({
        isLocked: () => locks.isLocked(profileId()),
        managePin: then => managePin(profile(), then),
        tell: status.tellPin,
    })
    const panel = useLibraryPanel({ games, questions, profileId, openGames, screen, locale, messages })
    const sampleShelf = useSampleShelf({
        ...dependencies,
        profileId,
        entries: games.entries,
        isLoaded: games.isLoaded,
        record: sampleRecord,
        refresh: games.refresh,
    })

    return { status, questions, games, files, folderGames, pin, panel, sampleShelf, pinAsked: asked, pinDone, pinClosed }
}
