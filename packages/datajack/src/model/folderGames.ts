import type { FolderGameFile, GamesFolderScan, GamesFolderSource } from '../../shared/gamesFolder'
import type { GameNames } from './gameNames'

/** What the library asks of the games folders the desktop player installs from. */
export interface GamesFolder {
    scan: () => Promise<GamesFolderScan>
    read: (file: FolderGameFile) => Promise<Uint8Array<ArrayBuffer>>
    /** Opens the player's own games folder in the system's file manager. */
    open: () => Promise<void>
    /** Moves a file of the player's own games folder to the system's trash. */
    trash: (file: TakenFile) => Promise<void>
}

/** A file a profile installed from a games folder: the content installed, and the game it holds. */
export interface TakenFile {
    source: GamesFolderSource
    path: string
    hash: string
    gameId: string
    game: GameNames
}

/** What a profile installed from the games folders, by file (`takenFileKey`). */
export type TakenFiles = Readonly<Record<string, TakenFile>>

/** What each profile installed from the games folders. If the record cannot be kept, the next look installs the files again. */
export interface TakenFilesRecord {
    read: (profileId: string) => TakenFiles
    write: (profileId: string, taken: TakenFiles) => void
}

/** A file whose game the player removed from the library: it comes back only when asked. */
export interface RemovedFolderGame {
    file: FolderGameFile
    gameId: string
    game: GameNames
}

export interface FolderGamesChoice {
    /** The files never installed, and those whose content changed since (a new release). */
    toInstall: FolderGameFile[]
    /** The files whose game the player removed, whatever their content now. */
    removed: RemovedFolderGame[]
}

/** What names a file from one look to the next: its folder and its path there. */
export function takenFileKey(file: Pick<FolderGameFile, 'source' | 'path'>): string {
    return `${file.source}:${file.path}`
}

/**
 * Which files of the games folders to install in a profile's library, given what it took before and the games it
 * has: a file never taken is new; a file taken whose game is gone was removed by the player; a file taken whose game
 * is installed comes again only when its content changed.
 */
export function chooseFolderGames(files: readonly FolderGameFile[], taken: TakenFiles, installedIds: ReadonlySet<string>): FolderGamesChoice {
    const choice: FolderGamesChoice = { toInstall: [], removed: [] }

    for (const file of files) {
        const before = Object.hasOwn(taken, takenFileKey(file)) ? taken[takenFileKey(file)] : undefined

        if (before === undefined) {
            choice.toInstall.push(file)
        } else if (!installedIds.has(before.gameId)) {
            choice.removed.push({ file, gameId: before.gameId, game: before.game })
        } else if (before.hash !== file.hash) {
            choice.toInstall.push(file)
        }
    }
    return choice
}

/** The record once the file was installed, holding that game. */
export function withTakenFile(taken: TakenFiles, file: FolderGameFile, gameId: string, game: GameNames): TakenFiles {
    return { ...taken, [takenFileKey(file)]: { source: file.source, path: file.path, hash: file.hash, gameId, game } }
}

/** The files of the player's own folder that installed the game and are still there: those offered to the trash once it is removed. */
export function ownFilesOf(taken: TakenFiles, files: readonly FolderGameFile[], gameId: string): TakenFile[] {
    const present = new Set(files.map(takenFileKey))

    return Object.values(taken).filter(file => file.source === 'own' && file.gameId === gameId && present.has(takenFileKey(file)))
}
