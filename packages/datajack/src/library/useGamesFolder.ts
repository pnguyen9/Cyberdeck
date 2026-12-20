/**
 * The games folders the desktop player installs from: a look through them when the library opens and when the
 * player asks, the games the player removed that are still there, and the files of the player's own folder offered
 * to the trash once their game is removed.
 */

import type { Locale } from '@cyberdeck/stage'
import { computed, ref, shallowReadonly, shallowRef, type Ref } from 'vue'
import { folderFileName, type FolderGameFile } from '../../shared/gamesFolder'
import type { GameLibrary, InstallOutcome, LibraryEntry } from '../model/gameLibrary'
import { gameNameIn, type GameNames } from '../model/gameNames'
import {
    chooseFolderGames,
    ownFilesOf,
    takenFileKey,
    withTakenFile,
    type GamesFolder,
    type RemovedFolderGame,
    type TakenFile,
    type TakenFilesRecord,
} from '../model/folderGames'
import type { Messages } from '../i18n/messages'
import type { LibraryStatusLine } from './useLibraryStatus'

export interface GamesFolderDependencies {
    folder: GamesFolder
    record: TakenFilesRecord
    library: () => Pick<GameLibrary, 'install' | 'list'>
    profileId: () => string
    messages: () => Messages['library']
    /** The language the games' names are shown in. */
    locale: () => Locale
    /** The games installed, as the library shows them, which tell the games the player removed. */
    entries: Readonly<Ref<readonly LibraryEntry[]>>
    /** Whether the library was read once: before, every game would look removed. */
    isLoaded: Readonly<Ref<boolean>>
    /** Reads the library again, once the games folders changed it. */
    refresh: () => Promise<void>
    status: Pick<LibraryStatusLine, 'tell' | 'fail' | 'clear'>
}

/** The files of the player's own folder that held a game just removed, offered to the trash. */
export interface FilesToTrash {
    game: GameNames
    files: TakenFile[]
}

export function useGamesFolder(dependencies: GamesFolderDependencies) {
    const { folder, record, library, profileId, messages, locale, entries, isLoaded, refresh, status } = dependencies
    const isLooking = ref(false)
    /** The files the last look found. */
    const found = shallowRef<readonly FolderGameFile[]>([])
    const taken = shallowRef(record.read(profileId()))
    const filesToTrash = shallowRef<FilesToTrash | null>(null)
    /** The look button's words: they wait while it looks. */
    const lookLabel = computed(() => isLooking.value ? messages().lookingForGames : messages().lookForGames)
    /** The files whose game the player removed, each listed once by game, with the sentence saying so. */
    const removedGames = computed((): { removed: RemovedFolderGame; text: string }[] => {
        if (!isLoaded.value) {
            return []
        }
        const removed = chooseFolderGames(found.value, taken.value, new Set(entries.value.map(entry => entry.id))).removed

        return removed
            .filter((game, index) => removed.findIndex(other => other.gameId === game.gameId) === index)
            .map(game => ({ removed: game, text: messages().removedInFolder({ gameName: gameNameIn(game.game, locale()) }) }))
    })
    /** The question offering a removed game's files to the trash, while it is asked. */
    const trashQuestion = computed(() => filesToTrash.value === null
        ? null
        : messages().trashFileQuestion({ gameName: gameNameIn(filesToTrash.value.game, locale()) }))

    /**
     * Installs the new files and the changed ones, and says how many it installed. A look the player did not ask for
     * says nothing when nothing was installed.
     */
    async function look(isAsked: boolean) {
        if (isLooking.value) {
            return
        }
        isLooking.value = true
        const owner = profileId()

        if (isAsked) {
            status.clear()
        }

        try {
            const scan = await folder.scan()
            const installedIds = new Set((await library().list(owner)).map(entry => entry.id))
            const failed = [...scan.unread]
            let count = 0

            found.value = scan.files

            for (const file of chooseFolderGames(scan.files, taken.value, installedIds).toInstall) {
                const isInstalled = await install(file, owner).then(() => true, () => false)

                if (isInstalled) {
                    count++
                } else {
                    failed.push(folderFileName(file))
                }
            }

            if (count > 0 || isAsked) {
                status.tell({ kind: 'folderInstalled', count })
            }

            if (failed.length > 0) {
                status.fail({ kind: 'folderFilesFailed', fileNames: failed })
            }

            if (count > 0) {
                await refresh()
            }
        } catch (error) {
            status.fail({ kind: 'failed', error })
        } finally {
            isLooking.value = false
        }
    }

    /** Installs a file in the profile's library and notes it taken. */
    async function install(file: FolderGameFile, owner: string): Promise<InstallOutcome> {
        const outcome = await library().install(await folder.read(file), owner)

        taken.value = withTakenFile(taken.value, file, outcome.gameId, outcome.game)
        record.write(owner, taken.value)
        return outcome
    }

    async function installAgain(removed: RemovedFolderGame) {
        status.clear()

        try {
            status.tell({ kind: 'installed', outcomes: [await install(removed.file, profileId())] })
        } catch (error) {
            status.fail({ kind: 'fileFailed', fileName: folderFileName(removed.file), isProfileFile: false, error })
        }
        await refresh()
    }

    /** Once a game was removed: offers its files of the player's own folder to the trash, if it came from there. */
    function gameRemoved(entry: LibraryEntry) {
        const files = ownFilesOf(taken.value, found.value, entry.id)

        filesToTrash.value = files.length === 0 ? null : { game: entry, files }
    }

    async function trashFiles() {
        const offered = filesToTrash.value

        filesToTrash.value = null

        if (offered === null) {
            return
        }

        try {
            for (const file of offered.files) {
                await folder.trash(file)
                found.value = found.value.filter(other => takenFileKey(other) !== takenFileKey(file))
            }
            status.tell({ kind: 'folderFilesTrashed', game: offered.game })
        } catch (error) {
            status.fail({ kind: 'failed', error })
        }
    }

    function keepFiles() {
        filesToTrash.value = null
    }

    async function openFolder() {
        try {
            await folder.open()
        } catch (error) {
            status.fail({ kind: 'failed', error })
        }
    }

    return {
        isLooking: shallowReadonly(isLooking),
        lookLabel,
        removedGames,
        trashQuestion,
        look,
        installAgain,
        gameRemoved,
        trashFiles,
        keepFiles,
        openFolder,
    }
}

export type GamesFolderPresenter = ReturnType<typeof useGamesFolder>
