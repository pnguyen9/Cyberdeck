/**
 * The files the library takes in and gives out: archives installed as games, saves and progress
 * opened from files, files dropped on the screen, and a game's progress offered as a file.
 */

import { mergeProgress, type ProgressData, type SaveData } from '@cyberdeck/core'
import type { SaveFiles, SaveStore, Scheduler } from '@cyberdeck/stage'
import { computed, ref, shallowReadonly, type Ref } from 'vue'
import type { Messages } from '../i18n/messages'
import type { GameLibrary, LibraryEntry } from '../model/gameLibrary'
import { isProfileFile } from '../model/profileFile'
import { droppedSave, readSaveOrProgress } from './libraryCards'
import { storedProgress } from './storedProgress'
import type { LibraryStatusLine } from './useLibraryStatus'

/** The progress file's address is freed a while after its link is followed, once the download has surely started. */
export const PROGRESS_FILE_KEPT_MILLISECONDS = 60_000

/** A file the player picked or dropped, as the page reads it. */
export type LibraryFile = Pick<File, 'name' | 'text' | 'arrayBuffer'>

export interface LibraryFilesDependencies {
    library: () => Pick<GameLibrary, 'install'>
    saveStore: () => SaveStore
    profileId: () => string
    messages: () => Messages['library']
    /** The games installed, which saves and progress loaded must belong to. */
    entries: Readonly<Ref<readonly LibraryEntry[]>>
    progressByGame: Readonly<Ref<ReadonlyMap<string, ProgressData>>>
    /** Reads the library again, once a file changed it. */
    refresh: () => Promise<void>
    /** Opens a game installed from a save. */
    play: (entry: LibraryEntry, resumeFrom: SaveData) => Promise<void>
    status: Pick<LibraryStatusLine, 'tell' | 'fail' | 'clear'>
    files: SaveFiles
    scheduler: Scheduler
}

export function useLibraryFiles(dependencies: LibraryFilesDependencies) {
    const { library, saveStore, profileId, messages, entries, progressByGame, refresh, play, status, files, scheduler } = dependencies
    const isInstalling = ref(false)
    /** Files are dragged over the library, which shows where they may be dropped. */
    const isDraggingOver = ref(false)
    /** The add button's words: they wait while games install. */
    const addGameLabel = computed(() => isInstalling.value ? messages().installing : messages().addGame)

    async function install(picked: readonly LibraryFile[]) {
        if (picked.length === 0) {
            return
        }
        isInstalling.value = true
        status.clear()
        const outcomes = []

        for (const file of picked) {
            let bytes: Uint8Array<ArrayBuffer> | null = null

            try {
                bytes = new Uint8Array(await file.arrayBuffer())
                outcomes.push(await library().install(bytes, profileId()))
            } catch (error) {
                status.fail({ kind: 'fileFailed', fileName: file.name, isProfileFile: bytes !== null && isProfileFile(bytes), error })
            }
        }
        status.tell(outcomes.length === 0 ? null : { kind: 'installed', outcomes })
        isInstalling.value = false
        await refresh()
    }

    /** Opens a save from a file, from this computer or another: its game must be installed. */
    async function loadSave(file: LibraryFile | undefined) {
        if (file === undefined) {
            return
        }
        status.clear()
        const read = await file.text().then(readSaveOrProgress, () => null)

        if (read === null) {
            status.fail({ kind: 'notASave', fileName: file.name })
            return
        }

        if ('progress' in read) {
            await loadProgress(file.name, read.progress)
            return
        }
        const save = read.save
        const entry = installedGame(save.game.id)

        if (entry === undefined) {
            status.fail({ kind: 'saveOfGameNotInstalled', fileName: file.name, gameName: save.game.name })
            return
        }
        await play(entry, save)
    }

    function installedGame(gameId: string): LibraryEntry | undefined {
        return entries.value.find(candidate => candidate.id === gameId)
    }

    /** A game's progress joined to the profile's: carried from another computer or another build. */
    async function loadProgress(fileName: string, progress: ProgressData) {
        const entry = installedGame(progress.game.id)

        if (entry === undefined) {
            status.fail({ kind: 'progressOfGameNotInstalled', fileName, gameName: progress.game.name })
            return
        }

        const merged = await merge(entry, progress)

        if (merged === 'notRead') {
            status.fail({ kind: 'progressNotMerged', fileName, gameName: entry.name })
            return
        }

        if (merged === 'notWritten') {
            status.fail({ kind: 'progressNotWritten', gameName: entry.name })
            return
        }
        status.tell({ kind: 'progressLoaded', gameName: entry.name })
        await refresh()
    }

    /**
     * Joins `progress` to the profile's progress of the game and writes the two. A profile whose
     * progress cannot be read is left alone: writing the file alone would lose what it had reached.
     */
    async function merge(entry: LibraryEntry, progress: ProgressData): Promise<'merged' | 'notRead' | 'notWritten'> {
        const own = await storedProgress(saveStore(), entry)

        if (own === null) {
            return 'notRead'
        }
        const isWritten = await saveStore().writeProgress(entry.id, mergeProgress(own, progress)).catch(() => false)

        return isWritten ? 'merged' : 'notWritten'
    }

    function dragOver(isOver: boolean) {
        isDraggingOver.value = isOver
    }

    /** Saves dropped are opened, anything else is installed as a game. */
    function drop(dropped: readonly LibraryFile[]) {
        const save = droppedSave(dropped)

        isDraggingOver.value = false

        if (save !== undefined) {
            void loadSave(save)
            return
        }
        void install(dropped)
    }

    /** The address of a game's progress as a file to download. Null when the profile has none for it. */
    function progressFileUrl(gameId: string): string | null {
        const progress = progressByGame.value.get(gameId)

        if (progress === undefined) {
            return null
        }
        const url = files.urlOf(JSON.stringify(progress, null, 2))

        scheduler.start(() => files.free(url), PROGRESS_FILE_KEPT_MILLISECONDS)
        return url
    }

    return {
        isInstalling: shallowReadonly(isInstalling),
        isDraggingOver: shallowReadonly(isDraggingOver),
        addGameLabel,
        install,
        loadSave,
        dragOver,
        drop,
        progressFileUrl,
    }
}

export type LibraryFiles = ReturnType<typeof useLibraryFiles>
