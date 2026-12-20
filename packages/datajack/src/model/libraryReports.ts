import type { ErasedData } from '@cyberdeck/stage'
import type { InstallOutcome } from './gameLibrary'
import type { GameNames } from './gameNames'
import type { PinOutcome } from './profileReports'

/** What the library tells the player went well, as codes, worded by `i18n/librarySentences.ts`. */
export type LibraryStatus =
    | { kind: 'installed'; outcomes: InstallOutcome[] }
    | { kind: 'progressLoaded'; game: GameNames }
    | { kind: 'erasedGameData'; game: GameNames; erased: ErasedData }
    | { kind: 'removed'; game: GameNames }
    | { kind: 'erasedAll'; withSaves: boolean }
    /** The games installed from the games folders: 0 when a look the player asked for found nothing new. */
    | { kind: 'folderInstalled'; count: number }
    /** The files of the player's games folder that held a game removed, moved to the trash. */
    | { kind: 'folderFilesTrashed'; game: GameNames }
    /** What the PIN dialog did to the profile's PIN. */
    | { kind: 'pin'; outcome: PinOutcome }

/** What the library tells the player went wrong, as codes, worded by `i18n/librarySentences.ts`. */
export type LibraryProblem =
    | { kind: 'failed'; error: unknown }
    /**
     * A file that could not be installed. A profile's file is named as a profile file, not as a broken
     * game.
     */
    | { kind: 'fileFailed'; fileName: string; isProfileFile: boolean; error: unknown }
    | { kind: 'notASave'; fileName: string }
    /** Files of the games folders that could not be read, or installed as games. */
    | { kind: 'folderFilesFailed'; fileNames: string[] }
    | { kind: 'saveOfGameNotInstalled'; fileName: string; gameName: string }
    | { kind: 'progressOfGameNotInstalled'; fileName: string; gameName: string }
    | { kind: 'progressNotWritten'; game: GameNames }
    /** The profile's progress of a game could not be read, so nothing was written over it. */
    | { kind: 'progressNotRead'; game: GameNames }
    /** A progress file not joined to the profile's, which could not be read. */
    | { kind: 'progressNotMerged'; fileName: string; game: GameNames }
    | { kind: 'cannotOpen'; game: GameNames; error: unknown }

/** What adding a sample did, told by the sample's card. */
export type SampleReport =
    | { kind: 'installed'; sampleId: string; outcome: InstallOutcome }
    /** The sample's files could not be had, which a new version of Datajack may explain when it runs from a host. */
    | { kind: 'notLoaded'; sampleId: string; sample: GameNames; isOnHost: boolean }
    | { kind: 'failed'; sampleId: string; error: unknown }
