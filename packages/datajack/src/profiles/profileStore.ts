import { required } from '@cyberdeck/core'
import type { SaveFolderChange } from '../../shared/bridge'
import { checkedProfileName } from '../../shared/profileNames'
import { createStorageSaveStore, readStoredJson, storageKeysStartingWith, writeStoredJson, type Locale, type SaveStore } from '@cyberdeck/stage'
import { PROFILES_KEY, savesKeyPrefix } from './profileKeys'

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
    /** Throws an error worded for the player when the name is blank or taken. */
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

/** Profiles kept in a `Storage` (`localStorage`), with their saves next to them. */
export function createBrowserProfileStore(getStorage: () => Storage, createId: () => string, now: () => string): ProfileStore {
    const read = (): ProfileList => {
        const value = readStoredJson(getStorage, PROFILES_KEY)

        return isProfileList(value) ? value : { profiles: [], lastUsedId: null }
    }
    const write = (list: ProfileList) => {
        if (!writeStoredJson(getStorage, PROFILES_KEY, list)) {
            throw new ProfilesNotKeptError()
        }
    }
    const saveStoreOf = (profileId: string) => createStorageSaveStore(getStorage, savesKeyPrefix(profileId))
    const find = (list: ProfileList, profileId: string) => {
        const profile = list.profiles.find(candidate => candidate.id === profileId)

        if (profile === undefined) {
            throw new Error(`No profile ${profileId}.`)
        }
        return profile
    }

    return {
        choosesSaveFolder: false,
        list: () => Promise.resolve(read()),
        defaultSaveFolder: () => Promise.resolve(null),
        chooseFolder: () => Promise.resolve(null),
        /* eslint-disable @typescript-eslint/require-await --
           a refused name or storage throws, and async hands that to callers as a rejection */
        create: async name => {
            const list = read()
            const profile: Profile = {
                id: createId(),
                name: checkedProfileName(name, list.profiles.map(other => other.name)),
                saveFolder: null,
                createdAt: now(),
            }

            write({ profiles: [...list.profiles, profile], lastUsedId: profile.id })
            return profile
        },
        rename: async (profileId, name) => {
            const list = read()
            const profile = find(list, profileId)
            const otherNames = list.profiles.filter(other => other !== profile).map(other => other.name)
            const renamed = { ...profile, name: checkedProfileName(name, otherNames) }

            write({ ...list, profiles: list.profiles.map(other => other === profile ? renamed : other) })
        },
        remove: async profileId => {
            const list = read()

            find(list, profileId)
            await saveStoreOf(profileId).eraseAll()
            write({
                profiles: list.profiles.filter(profile => profile.id !== profileId),
                lastUsedId: list.lastUsedId === profileId ? null : list.lastUsedId,
            })
        },
        use: async profileId => {
            const list = read()

            if (profileId !== null) find(list, profileId)
            write({ ...list, lastUsedId: profileId })
        },
        changeSaveFolder: () => Promise.reject(new Error('The browser keeps the saves itself.')),
        saveStore: saveStoreOf,
        // Keys are `<prefix><game>:<slot>`, a game's identifier holding no colon.
        savedGames: async profileId => {
            const prefix = savesKeyPrefix(profileId)

            return [...new Set(storageKeysStartingWith(getStorage(), prefix).map(key => required(key.slice(prefix.length).split(':')[0])))]
        },
    /* eslint-enable @typescript-eslint/require-await */
    }
}

function isProfileList(value: unknown): value is ProfileList {
    if (typeof value !== 'object' || value === null || !('profiles' in value) || !Array.isArray(value.profiles)) {
        return false
    }
    return value.profiles.every(profile => typeof profile === 'object' && profile !== null
    && typeof profile.id === 'string' && typeof profile.name === 'string' && typeof profile.createdAt === 'string')
}
