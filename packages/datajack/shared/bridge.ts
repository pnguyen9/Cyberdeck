import type { DialogLanguage } from '@cyberdeck/desktop/dialogLanguage'
import type { ChannelBridge } from '@cyberdeck/desktop/invoke'
import type { GamesFolderScan, GamesFolderSource } from './gamesFolder.js'
import type { FolderTaken, SaveFolderChange } from './saveFolderChange.js'

/**
 * What the desktop shell offers the player page. The page reaches it through `window[DESKTOP_BRIDGE_NAME]`,
 * exposed by the preload script; every call crosses processes, hence the promises on the page side.
 */

export interface ProfileRecord {
    id: string
    name: string
    /** Absolute folder holding one subfolder of saves per game. */
    saveFolder: string
    createdAt: string
}

export interface ProfileList {
    profiles: ProfileRecord[]
    /** The profile played last, opened directly at the next start; null once the player switched profile. */
    lastUsedId: string | null
}

export interface DesktopChannels {
    'profiles:list': () => ProfileList
    'profiles:defaultSaveFolder': (name: string) => string
    /** Opens the system folder picker, titled in the page's language; null when the player cancels. */
    'profiles:chooseFolder': (language: DialogLanguage) => string | null
    /** A null folder means the default one for the name. */
    'profiles:create': (name: string, saveFolder: string | null) => ProfileRecord | FolderTaken
    'profiles:rename': (profileId: string, name: string) => void
    /** Forgets the profile; its save files stay where they are. */
    'profiles:remove': (profileId: string) => void
    'profiles:use': (profileId: string | null) => void
    'profiles:changeSaveFolder': (profileId: string, saveFolder: string) => SaveFolderChange | FolderTaken
    'saves:read': (profileId: string, gameId: string, slot: string) => string | null
    'saves:write': (profileId: string, gameId: string, slot: string, text: string) => void
    'saves:eraseAll': (profileId: string) => void
    'saves:erase': (profileId: string, gameId: string, slots: string[]) => void
    /** The games the profile's save folder holds saves or progress of, installed or not. */
    'saves:games': (profileId: string) => string[]
    'library:listManifests': (profileId: string) => string[]
    'library:listAllManifests': () => string[]
    'library:readManifest': (profileId: string, gameId: string) => string | null
    'library:writeManifest': (profileId: string, gameId: string, text: string) => void
    'library:readChapter': (profileId: string, gameId: string, chapterId: string) => string | null
    'library:writeChapter': (profileId: string, gameId: string, chapterId: string, text: string) => void
    'library:hasAsset': (fileName: string) => boolean
    'library:writeAsset': (fileName: string, bytes: Uint8Array) => void
    /** Null when the file is not stored. */
    'library:readAsset': (fileName: string) => Uint8Array | null
    'library:removeGame': (profileId: string, gameId: string) => void
    'library:removeLibrary': (profileId: string) => void
    'library:removeAssetsExcept': (fileNames: string[]) => void
    /** The games installed before each profile had its own library: read, then removed once copied into each. */
    'library:listEarlierManifests': () => string[]
    'library:readEarlierChapter': (gameId: string, chapterId: string) => string | null
    'library:removeEarlierGame': (gameId: string) => void
    /** The game archives in the games folders: the player's own and those a store fills. */
    'gamesFolder:scan': () => GamesFolderScan
    'gamesFolder:read': (source: GamesFolderSource, path: string) => Uint8Array
    /** Opens the player's own games folder in the system's file manager. */
    'gamesFolder:open': () => void
    /** Moves a file of the player's own games folder to the system's trash. */
    'gamesFolder:trash': (path: string) => void
}

/** Where the page loads installed assets from, by file name. */
export const INSTALLED_ASSETS_PATH = '/installed-assets/'

export type DesktopChannel = keyof DesktopChannels

export type DesktopBridge = ChannelBridge<DesktopChannels>

/** Where the preload script exposes the bridge on the player page's window. */
export const DESKTOP_BRIDGE_NAME = 'datajackDesktop'
