import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, readdir, readFile, stat } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'
import { createTurnQueue } from '@cyberdeck/desktop/turnQueue'
import { FOLDER_GAME_EXTENSION, folderFileName, type GamesFolderScan, type GamesFolderSource } from '../shared/gamesFolder.js'

/**
 * Steam's id for Datajack, which names its Workshop folder (`steamapps/workshop/content/<id>/`). Null until Steam
 * assigns it: until then no Workshop folder is looked through.
 */
export const STEAM_APP_ID: string | null = null
/** The folder inside the install where Steam places the DLC's archives, as the DLC depots are set up on Steam. */
export const STEAM_DLC_FOLDER = 'dlc'
/** The player's own games folder, in the application's data folder. */
export const OWN_GAMES_FOLDER = 'Games'
/** How deep in a games folder archives are looked for: a Workshop item is a folder of its own, which may hold another. */
const MAXIMUM_DEPTH = 3

/** Each games folder, by source; null for a store's folder this build does not have. */
export type GamesFolderPlaces = Readonly<Record<GamesFolderSource, string | null>>

/** The folder Datajack is installed in: the executable's, or the one holding the macOS application bundle. */
export function installFolderOf(executablePath: string): string {
    const folder = dirname(executablePath)
    const bundle = /\.app[\\/]Contents[\\/]MacOS$/.exec(folder)

    return bundle === null ? folder : dirname(folder.slice(0, bundle.index + '.app'.length))
}

/**
 * The games folders: the player's own, in `dataFolder`, and Steam's when Datajack is installed by Steam, in
 * `<library>/steamapps/common/<install>`. The Workshop folder needs Steam's id for the application.
 */
export function gamesFolderPlaces(dataFolder: string, installFolder: string, steamAppId: string | null): GamesFolderPlaces {
    const steamApps = dirname(dirname(installFolder))
    const isSteamInstall = basename(dirname(installFolder)).toLowerCase() === 'common' && basename(steamApps).toLowerCase() === 'steamapps'

    return {
        own: join(dataFolder, OWN_GAMES_FOLDER),
        steamDlc: isSteamInstall ? join(installFolder, STEAM_DLC_FOLDER) : null,
        workshop: isSteamInstall && steamAppId !== null ? join(steamApps, 'workshop', 'content', steamAppId) : null,
    }
}

export interface GamesFoldersOptions {
    places: GamesFolderPlaces
    /** Opens a folder in the system's file manager; resolves to an error message, empty when it opened. */
    openFolder: (path: string) => Promise<string>
    /** Moves a file to the system's trash, from where the player can bring it back. */
    trash: (path: string) => Promise<void>
}

/** A file's hash, kept while its size and modification time stay the same. */
interface KnownHash {
    size: number
    modifiedAt: number
    hash: string
}

/**
 * Looks through the games folders for game archives and reads them for the page. Hashes are kept while Datajack
 * runs, so a look at an unchanged folder reads no file again. A path the page names is checked to stay inside its
 * folder; only the player's own folder has its files moved to the trash.
 */
export class GamesFolders {
    private readonly inTurn = createTurnQueue()
    private readonly knownHashes = new Map<string, KnownHash>()

    constructor(private readonly options: GamesFoldersOptions) {}

    scan(): Promise<GamesFolderScan> {
        return this.inTurn(async () => {
            const scan: GamesFolderScan = { files: [], unread: [] }

            await mkdir(this.ownFolder, { recursive: true })

            for (const [source, folder] of Object.entries(this.options.places) as [GamesFolderSource, string | null][]) {
                if (folder !== null) {
                    await this.scanFolder(source, folder, folder, 1, scan)
                }
            }
            return scan
        })
    }

    /** An archive's content; throws on a file that is no archive. */
    read(source: GamesFolderSource, path: string): Promise<Uint8Array> {
        return this.inTurn(async () => {
            if (!isArchiveName(path)) {
                throw new Error(`Not a game archive: ${JSON.stringify(path)}`)
            }
            return new Uint8Array(await readFile(this.pathOf(source, path)))
        })
    }

    /** Opens the player's own folder, made first when there is none. */
    open(): Promise<void> {
        return this.inTurn(async () => {
            await mkdir(this.ownFolder, { recursive: true })
            const problem = await this.options.openFolder(this.ownFolder)

            if (problem !== '') {
                throw new Error(problem)
            }
        })
    }

    /** Moves a file of the player's own folder to the trash. A store's files are the store's to remove. */
    trashOwnFile(path: string): Promise<void> {
        return this.inTurn(() => this.options.trash(this.pathOf('own', path)))
    }

    private get ownFolder(): string {
        return this.pathOf('own', '')
    }

    /** The file's absolute path; throws on a folder this build does not have, or a path leaving its folder. */
    private pathOf(source: GamesFolderSource, path: string): string {
        const folder = typeof source === 'string' && Object.hasOwn(this.options.places, source) ? this.options.places[source] : null

        if (folder === null || typeof path !== 'string' || isAbsolute(path) || path.split('/').some(segment => segment === '..' || segment.includes('\\'))) {
            throw new Error(`Invalid games folder file ${JSON.stringify(path)}`)
        }
        return join(folder, ...path.split('/'))
    }

    private async scanFolder(source: GamesFolderSource, root: string, folder: string, depth: number, scan: GamesFolderScan) {
        const entries = await readdir(folder, { withFileTypes: true }).catch(() => [])

        for (const entry of entries) {
            const path = join(folder, entry.name)

            if (entry.isDirectory() && depth < MAXIMUM_DEPTH) {
                await this.scanFolder(source, root, path, depth + 1, scan)
            } else if (entry.isFile() && isArchiveName(entry.name)) {
                const file = { source, path: relative(root, path).split(sep).join('/') }
                const hash = await this.hashOf(path).catch(() => null)

                if (hash === null) {
                    scan.unread.push(folderFileName(file))
                } else {
                    scan.files.push({ ...file, hash })
                }
            }
        }
    }

    private async hashOf(path: string): Promise<string> {
        const { size, mtimeMs: modifiedAt } = await stat(path)
        const known = this.knownHashes.get(path)

        if (known?.size === size && known.modifiedAt === modifiedAt) {
            return known.hash
        }
        const hash = await new Promise<string>((resolve, reject) => {
            const hasher = createHash('sha256')

            createReadStream(path)
                .on('data', chunk => hasher.update(chunk))
                .on('end', () => {
                    resolve(hasher.digest('hex'))
                })
                .on('error', reject)
        })

        this.knownHashes.set(path, { size, modifiedAt, hash })
        return hash
    }
}

function isArchiveName(name: unknown): boolean {
    return typeof name === 'string' && name.toLowerCase().endsWith(FOLDER_GAME_EXTENSION)
}
