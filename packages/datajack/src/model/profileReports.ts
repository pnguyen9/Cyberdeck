import type { ProfileNameProblem } from '../../shared/profileNames'

/** What the profiles screen tells the player went well, as codes, worded by `i18n/profileSentences.ts`. */
export type ProfilesReport =
    | { kind: 'folderChanged'; profileName: string; folder: string; moved: number; keptInNewFolder: number }
    | { kind: 'imported'; profileName: string; games: number; saves: number }
    | { kind: 'removed'; profileName: string }

/** What the profiles screen tells the player went wrong, as codes, worded by `i18n/profileSentences.ts`. */
export type ProfilesProblem =
    | { kind: 'failed'; error: unknown }
    /** A name refused before the store would refuse it, `name` trimmed. */
    | { kind: 'nameRefused'; problem: ProfileNameProblem; name: string }
    /** A save folder another profile saves in, as the desktop compares folders. */
    | { kind: 'folderTaken' }
    | { kind: 'exportFailed'; profileName: string; error: unknown }
    /** A profile file that could not be read or imported. */
    | { kind: 'fileError'; fileName: string; error: unknown }

/** What the PIN dialog did to a profile's PIN, told to the player once it closes. */
export interface PinOutcome {
    kind: 'pinSet' | 'pinChanged' | 'pinRemoved'
    profileName: string
}

/** What the PIN dialog says went wrong: storage that failed, two PINs that differ, or a wrong PIN. */
export type PinProblem =
    | { kind: 'failed' }
    | { kind: 'differ' }
    | { kind: 'wrong'; triesLeft: number }
