import type { SaveFolderChange } from '../../shared/saveFolderChange'
import type { Locale, SaveStore } from '@cyberdeck/stage'

/** Who is playing, and where their saves go. */
export interface Profile {
    id: string
    name: string
    /** Null in the browser, which keeps the saves itself. */
    saveFolder: string | null
    createdAt: string
}

export interface ProfileList {
    profiles: Profile[]
    /** Opened directly at the next start, without asking again. */
    lastUsedId: string | null
}

export interface ProfileStore {
    /** True on the desktop, where saves are files in a folder the player chooses. */
    readonly choosesSaveFolder: boolean
    list: () => Promise<ProfileList>
    /** Where a new profile of that name saves unless the player chooses. Null in the browser. */
    defaultSaveFolder: (name: string) => Promise<string | null>
    /** Asks the player for a folder, in their language. Null when cancelled, and always in the browser. */
    chooseFolder: (locale: Locale) => Promise<string | null>
    /**
     * Rejects a blank, too long or taken name: in the browser with the English error of `checkedProfileName`, on the
     * desktop with `ProfilesNotKeptError`. The profiles screen refuses such names first, so neither reaches the player.
     */
    create: (name: string, saveFolder: string | null) => Promise<Profile>
    rename: (profileId: string, name: string) => Promise<void>
    /** Forgets the profile. Desktop save files stay on the disk. Browser saves are deleted with it. */
    remove: (profileId: string) => Promise<void>
    /**
     * The profile that opens directly at the next start. Null after switching, so that the profiles
     * screen shows.
     */
    use: (profileId: string | null) => Promise<void>
    changeSaveFolder: (profileId: string, saveFolder: string) => Promise<SaveFolderChange>
    saveStore: (profileId: string) => SaveStore
    /** The games the profile has saves or progress of, installed or not. */
    savedGames: (profileId: string) => Promise<string[]>
}

/** Storage refused to keep the list of profiles: full or blocked. Worded for the player by `describeError`. */
export class ProfilesNotKeptError extends Error {
    constructor() {
        super('The profiles could not be kept: storage refused it.')
        this.name = 'ProfilesNotKeptError'
    }
}
