/**
 * The games of a profile's library: what is installed, the autosaves and progress shown on their
 * cards, installing archives, loading saves and progress from files, opening a game, and the
 * questions asked before removing or erasing.
 */

import { emptyProgressOf, mergeProgress, type PlayableStory, type ProgressData, type SaveData } from '@cyberdeck/core'
import { AUTOSAVE_SLOT, type ErasedData, type Locale, type SaveFiles, type SaveStore, type Scheduler } from '@cyberdeck/stage'
import { computed, ref, shallowReadonly, shallowRef, watch } from 'vue'
import { describeLibraryProblem, describeLibraryStatus, type LibraryStatusWords } from '../i18n/librarySentences'
import type { Messages } from '../i18n/messages'
import { isProfileFile } from '../model/profileFile'
import type { GameLibrary, LibraryEntry } from '../model/gameLibrary'
import { droppedSave, gameLanguage, libraryCard, readSaveOrProgress, resumeLanguage } from './libraryCards'
import type { LibraryProblem, LibraryStatus } from '../model/libraryReports'
import type { PinOutcome } from '../model/profileReports'
import type { QuestionAction } from './questionAction'

/** The progress file's address is freed a while after its link is followed, once the download has surely started. */
export const PROGRESS_FILE_KEPT_MILLISECONDS = 60_000

/** A file the player picked or dropped, as the page reads it. */
export type LibraryFile = Pick<File, 'name' | 'text' | 'arrayBuffer'>

export interface LibraryGamesDependencies {
    library: () => Pick<GameLibrary, 'list' | 'install' | 'open' | 'remove' | 'removeAll'>
    saveStore: () => SaveStore
    profileId: () => string
    /** Datajack's language, which a game plays in when it has it and the profile picked none, and the games are sorted in. */
    locale: () => Locale
    messages: () => Messages['library']
    /** The PIN dialog's words, which tell what it did to the profile's PIN. */
    pinMessages: () => Messages['pin']
    describeError: (error: unknown) => string
    /** Runs an action on the profile's saves or progress: at once, or once the profile's PIN is entered. */
    withPin: (action: () => unknown) => void
    /** A game opened to play, from its start or from a save. */
    play: (story: PlayableStory, resumeFrom: SaveData | null) => void
    /** A game opened on its map or its gallery. */
    show: (story: PlayableStory, view: 'map' | 'gallery') => void
    files: SaveFiles
    scheduler: Scheduler
}

export type LibraryGames = ReturnType<typeof useLibraryGames>

/** The words of the status line: the library's, with the PIN dialog's for what it did to the profile's PIN. */
function statusWordsOf({ messages, pinMessages, locale }: LibraryGamesDependencies): LibraryStatusWords {
    return { text: messages(), pin: pinMessages(), locale: locale() }
}

export function useLibraryGames(dependencies: LibraryGamesDependencies) {
    const { library, saveStore, profileId, locale, messages, describeError, files, scheduler } = dependencies
    /** The games as the library lists them. */
    const listed = shallowRef<LibraryEntry[]>([])
    /** The games by name, in the order of Datajack's language. */
    const entries = computed(() => {
        const collator = new Intl.Collator(locale())

        return [...listed.value].sort((first, second) => collator.compare(first.name, second.name))
    })
    const autosaves = shallowRef<ReadonlyMap<string, SaveData>>(new Map())
    const progressByGame = shallowRef<ReadonlyMap<string, ProgressData>>(new Map())
    const isLoaded = ref(false)
    const isInstalling = ref(false)
    /** Files are dragged over the library, which shows where they may be dropped. */
    const isDraggingOver = ref(false)
    const status = shallowRef<LibraryStatus | null>(null)
    const problem = shallowRef<LibraryProblem | null>(null)
    /** The game whose removal, restart over an autosave, or erasing waits for confirmation. */
    const confirming = ref<{ gameId: string; action: QuestionAction } | null>(null)
    /** Erasing what Datajack keeps waits for the player to say what. */
    const isConfirmingErase = ref(false)

    const languageOf = (entry: LibraryEntry) => gameLanguage(entry, progressByGame.value.get(entry.id)?.language, locale())
    /** What went well, worded for the player. */
    const statusText = computed(() => status.value === null ? null : describeLibraryStatus(status.value, statusWordsOf(dependencies)))
    /** What went wrong, worded for the player. */
    const problemText = computed(() => problem.value === null ? null : describeLibraryProblem(problem.value, messages(), describeError))
    /** The add button's words: they wait while games install. */
    const addGameLabel = computed(() => isInstalling.value ? messages().installing : messages().addGame)
    const cards = computed(() => entries.value.map(entry =>
        libraryCard(entry, autosaves.value.get(entry.id) ?? null, progressByGame.value.get(entry.id) ?? null, locale())))

    async function refresh() {
        try {
            listed.value = await library().list(profileId())
            const found = await Promise.all(
                entries.value.map(async entry => [entry.id, await saveStore().read(entry.id, AUTOSAVE_SLOT)] as const),
            )

            autosaves.value = new Map(found.filter((pair): pair is readonly [string, SaveData] => pair[1] !== null))
            const progress = await Promise.all(entries.value.map(async entry => [entry.id, await saveStore().readProgress(entry.id)] as const))

            progressByGame.value = new Map(progress.filter((pair): pair is readonly [string, ProgressData] => pair[1] !== null))
        } catch (error) {
            problem.value = { kind: 'failed', error }
        } finally {
            isLoaded.value = true
        }
    }
    watch(saveStore, refresh)

    async function install(picked: readonly LibraryFile[]) {
        if (picked.length === 0) {
            return
        }
        isInstalling.value = true
        status.value = null
        problem.value = null
        const outcomes = []

        for (const file of picked) {
            let bytes: Uint8Array<ArrayBuffer> | null = null

            try {
                bytes = new Uint8Array(await file.arrayBuffer())
                outcomes.push(await library().install(bytes, profileId()))
            } catch (error) {
                problem.value = { kind: 'fileFailed', fileName: file.name, isProfileFile: bytes !== null && isProfileFile(bytes), error }
            }
        }
        status.value = outcomes.length === 0 ? null : { kind: 'installed', outcomes }
        isInstalling.value = false
        await refresh()
    }

    /** Opens a save from a file, from this computer or another: its game must be installed. */
    async function loadSave(file: LibraryFile | undefined) {
        if (file === undefined) {
            return
        }
        status.value = null
        problem.value = null
        const read = await file.text().then(readSaveOrProgress, () => null)

        if (read === null) {
            problem.value = { kind: 'notASave', fileName: file.name }
            return
        }

        if ('progress' in read) {
            await loadProgress(file.name, read.progress)
            return
        }
        const save = read.save
        const entry = entries.value.find(candidate => candidate.id === save.game.id)

        if (entry === undefined) {
            problem.value = { kind: 'saveOfGameNotInstalled', fileName: file.name, gameName: save.game.name }
            return
        }
        await play(entry, save)
    }

    /** A game's progress joined to the profile's: carried from another computer or another build. */
    async function loadProgress(fileName: string, progress: ProgressData) {
        const entry = entries.value.find(candidate => candidate.id === progress.game.id)

        if (entry === undefined) {
            problem.value = { kind: 'progressOfGameNotInstalled', fileName, gameName: progress.game.name }
            return
        }
        const own = await saveStore().readProgress(entry.id) ?? emptyProgressOf({ id: entry.id, name: entry.name })

        if (!await saveStore().writeProgress(entry.id, mergeProgress(own, progress))) {
            problem.value = { kind: 'progressNotWritten', gameName: entry.name }
            return
        }
        status.value = { kind: 'progressLoaded', gameName: entry.name }
        await refresh()
    }

    /** Saves dropped are opened, anything else is installed as a game. */
    function dragOver(isOver: boolean) {
        isDraggingOver.value = isOver
    }

    function drop(dropped: readonly LibraryFile[]) {
        const save = droppedSave(dropped)

        isDraggingOver.value = false

        if (save !== undefined) {
            void loadSave(save)
            return
        }
        void install(dropped)
    }

    /** The language shows on the card at once, and goes back to the one before when the profile's progress cannot keep it. */
    async function pickLanguage(entry: LibraryEntry, language: string) {
        const before = progressByGame.value.get(entry.id)
        const progress = { ...before ?? emptyProgressOf({ id: entry.id, name: entry.name }), language }

        progressByGame.value = new Map([...progressByGame.value, [entry.id, progress]])
        const isWritten = await saveStore().writeProgress(entry.id, progress).catch(() => false)

        if (!isWritten) {
            const restored = new Map(progressByGame.value)

            if (before === undefined) {
                restored.delete(entry.id)
            } else {
                restored.set(entry.id, before)
            }
            progressByGame.value = restored
            problem.value = { kind: 'progressNotWritten', gameName: entry.name }
        }
    }

    async function play(entry: LibraryEntry, resumeFrom: SaveData | null) {
        confirming.value = null

        try {
            const language = resumeLanguage(entry, resumeFrom, languageOf(entry))

            dependencies.play(await library().open(entry.id, profileId(), language), resumeFrom)
        } catch (error) {
            problem.value = { kind: 'cannotOpen', gameName: entry.name, error }
        }
    }

    async function show(entry: LibraryEntry, view: 'map' | 'gallery') {
        try {
            dependencies.show(await library().open(entry.id, profileId(), languageOf(entry)), view)
        } catch (error) {
            problem.value = { kind: 'cannotOpen', gameName: entry.name, error }
        }
    }

    /** Starting over a game with an autosave asks first, as the autosave is replaced. */
    function startOver(entry: LibraryEntry, hasAutosave: boolean) {
        if (hasAutosave && confirming.value?.gameId !== entry.id) {
            confirming.value = { gameId: entry.id, action: 'restart' }
            return
        }
        void play(entry, null)
    }

    /** The question a game's panel asks, null when it asks none. */
    function questionFor(gameId: string): QuestionAction | null {
        return confirming.value?.gameId === gameId ? confirming.value.action : null
    }

    function ask(gameId: string, action: QuestionAction) {
        confirming.value = { gameId, action }
    }

    function cancelQuestion() {
        confirming.value = null
    }

    /** Erases one game's saves, or its progress, or both. The game stays installed. */
    function eraseGameData(entry: LibraryEntry, erased: ErasedData) {
        dependencies.withPin(() => eraseGameDataNow(entry, erased))
    }

    async function eraseGameDataNow(entry: LibraryEntry, erased: ErasedData) {
        confirming.value = null

        try {
            await saveStore().eraseGame(entry.id, erased)
            status.value = { kind: 'erasedGameData', gameName: entry.name, erased }
        } catch (error) {
            problem.value = { kind: 'failed', error }
        }
        await refresh()
    }

    async function remove(entry: LibraryEntry) {
        confirming.value = null

        try {
            await library().remove(entry.id, profileId())
            status.value = { kind: 'removed', gameName: entry.name }
        } catch (error) {
            problem.value = { kind: 'failed', error }
        }
        await refresh()
    }

    function askEraseAll(asked: boolean) {
        isConfirmingErase.value = asked
    }

    /**
     * The profile's library is emptied, and the other profiles' libraries are left alone. Erasing its
     * saves and progress asks for its PIN.
     */
    function eraseAll(withSaves: boolean) {
        if (withSaves) {
            dependencies.withPin(() => eraseAllNow(true))
        } else {
            void eraseAllNow(false)
        }
    }

    async function eraseAllNow(withSaves: boolean) {
        isConfirmingErase.value = false
        confirming.value = null

        try {
            await library().removeAll(profileId())

            if (withSaves) {
                await saveStore().eraseAll()
            }
            status.value = { kind: 'erasedAll', withSaves }
        } catch (error) {
            problem.value = { kind: 'failed', error }
        }
        await refresh()
    }

    /** What the PIN dialog did, told in the library's status line. */
    function tell(outcome: PinOutcome | null) {
        status.value = outcome === null ? null : { kind: 'pin', outcome }
        problem.value = null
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
        entries,
        progressByGame: shallowReadonly(progressByGame),
        cards,
        isLoaded: shallowReadonly(isLoaded),
        isInstalling: shallowReadonly(isInstalling),
        addGameLabel,
        isDraggingOver: shallowReadonly(isDraggingOver),
        status: shallowReadonly(status),
        problem: shallowReadonly(problem),
        statusText,
        problemText,
        confirming: shallowReadonly(confirming),
        isConfirmingErase: shallowReadonly(isConfirmingErase),
        refresh,
        install,
        loadSave,
        dragOver,
        drop,
        pickLanguage,
        play,
        show,
        startOver,
        questionFor,
        ask,
        cancelQuestion,
        eraseGameData,
        remove,
        askEraseAll,
        eraseAll,
        tell,
        progressFileUrl,
    }
}
