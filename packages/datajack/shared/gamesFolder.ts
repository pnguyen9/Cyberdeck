/**
 * The games folders the desktop player installs from: the player's own `Games` folder, in the data folder, and the
 * folders a store fills, Steam's DLC folder inside the install and the Workshop items the player subscribed to.
 */

/** Which games folder a file lies in. Only the player's own folder (`own`) has its files deleted by Datajack. */
export type GamesFolderSource = 'own' | 'steamDlc' | 'workshop'

/** A game archive found in a games folder. */
export interface FolderGameFile {
    source: GamesFolderSource
    /** Its path inside its folder, with `/`: with the source, what names the file from one scan to the next. */
    path: string
    /** The SHA-256 of its content, in hexadecimal: a file whose hash changed is a new release of its game. */
    hash: string
}

/** What a look through the games folders found: the archives, and the files that could not be read, by name. */
export interface GamesFolderScan {
    files: FolderGameFile[]
    unread: string[]
}

/** The archives the games folders hold, by their extension. */
export const FOLDER_GAME_EXTENSION = '.zip'

/** The file's name, without its folders. */
export function folderFileName(file: Pick<FolderGameFile, 'path'>): string {
    return file.path.slice(file.path.lastIndexOf('/') + 1)
}
