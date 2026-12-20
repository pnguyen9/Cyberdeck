/**
 * The games of a profile's library: what is installed, the autosaves and progress shown on their
 * cards, the language each plays in, opening a game, and removing or erasing what the player
 * confirmed.
 */

import { emptyProgressOf, type PlayableStory, type ProgressData, type SaveData } from '@cyberdeck/core'
import { AUTOSAVE_SLOT, type ErasedData, type Locale, type SaveStore } from '@cyberdeck/stage'
import { computed, ref, shallowReadonly, shallowRef, watch } from 'vue'
import type { GameLibrary, LibraryEntry } from '../model/gameLibrary'
import { gameLanguage, libraryCard, resumeLanguage } from './libraryCards'
import type { LibraryQuestions } from './useLibraryQuestions'
import type { LibraryStatusLine } from './useLibraryStatus'
import { storedProgress } from './storedProgress'

export interface LibraryGamesDependencies {
    library: () => Pick<GameLibrary, 'list' | 'open' | 'remove' | 'removeAll'>
    saveStore: () => SaveStore
    profileId: () => string
    /** Datajack's language, which a game plays in when it has it and the profile picked none, and the games are sorted in. */
    locale: () => Locale
    /** Runs an action on the profile's saves or progress: at once, or once the profile's PIN is entered. */
    withPin: (action: () => unknown) => void
    /** A game opened to play, from its start or from a save. */
    play: (story: PlayableStory, resumeFrom: SaveData | null) => void
    /** A game opened on its map or its gallery. */
    show: (story: PlayableStory, view: 'map' | 'gallery') => void
    status: Pick<LibraryStatusLine, 'tell' | 'fail'>
    /** Told once a game left the library at the player's request. */
    removed: (entry: LibraryEntry) => void
    questions: Pick<LibraryQuestions, 'questionFor' | 'ask' | 'cancelQuestion' | 'askEraseAll'>
}

export type LibraryGames = ReturnType<typeof useLibraryGames>

export function useLibraryGames(dependencies: LibraryGamesDependencies) {
    const { library, saveStore, profileId, locale, status, questions } = dependencies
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

    const languageOf = (entry: LibraryEntry) => gameLanguage(entry, progressByGame.value.get(entry.id)?.language, locale())
    // By the name each card shows, in the language its game is played in.
    const cards = computed(() => {
        const collator = new Intl.Collator(locale())

        return entries.value
            .map(entry => libraryCard(entry, autosaves.value.get(entry.id) ?? null, progressByGame.value.get(entry.id) ?? null, locale()))
            .sort((first, second) => collator.compare(first.entry.name, second.entry.name))
    })

    async function refresh() {
        try {
            listed.value = await library().list(profileId())
            const found = await Promise.all(
                entries.value.map(async entry => [entry.id, await saveStore().read(entry.id, AUTOSAVE_SLOT)] as const),
            )

            autosaves.value = new Map(found.filter((pair): pair is readonly [string, SaveData] => pair[1] !== null))
            await readProgressOfGames()
        } catch (error) {
            status.fail({ kind: 'failed', error })
        } finally {
            isLoaded.value = true
        }
    }
    watch(saveStore, refresh)

    /** The progress shown on the cards. A game whose progress cannot be read shows none, and the status line says so. */
    async function readProgressOfGames() {
        const read = await Promise.all(entries.value.map(async entry => ({ entry, progress: await saveStore().readProgress(entry.id).catch(() => undefined) })))
        const unread = read.find(game => game.progress === undefined)

        progressByGame.value = new Map(read.flatMap(({ entry, progress }) => progress == null ? [] : [[entry.id, progress] as const]))

        if (unread !== undefined) {
            status.fail({ kind: 'progressNotRead', game: unread.entry })
        }
    }

    /** The language shows on the card at once, and goes back to the one before when the profile's progress cannot keep it. */
    async function pickLanguage(entry: LibraryEntry, language: string) {
        const before = progressByGame.value.get(entry.id)

        showProgress(entry.id, { ...before ?? emptyProgressOf({ id: entry.id, name: entry.name }), language })
        const kept = await keepLanguage(entry, language)

        if (typeof kept === 'string') {
            showProgress(entry.id, before)
            status.fail({ kind: kept, game: entry })
            return
        }
        showProgress(entry.id, kept)
    }

    /** The language written into the game's progress as the store keeps it, or what kept it from being written. */
    async function keepLanguage(entry: LibraryEntry, language: string): Promise<ProgressData | 'progressNotRead' | 'progressNotWritten'> {
        const stored = await storedProgress(saveStore(), entry)

        if (stored === null) {
            return 'progressNotRead'
        }
        const progress = { ...stored, language }

        return await saveStore().writeProgress(entry.id, progress).catch(() => false) ? progress : 'progressNotWritten'
    }

    function showProgress(gameId: string, progress: ProgressData | undefined) {
        const shown = new Map(progressByGame.value)

        if (progress === undefined) {
            shown.delete(gameId)
        } else {
            shown.set(gameId, progress)
        }
        progressByGame.value = shown
    }

    async function play(entry: LibraryEntry, resumeFrom: SaveData | null) {
        questions.cancelQuestion()

        try {
            const language = resumeLanguage(entry, resumeFrom, languageOf(entry))

            dependencies.play(await open(entry, language), resumeFrom)
        } catch (error) {
            status.fail({ kind: 'cannotOpen', game: entry, error })
        }
    }

    /**
     * The game, in `language`, once its progress was read: a progress the store fails to read throws,
     * so that no game starts from nothing and writes over what the profile had reached.
     */
    async function open(entry: LibraryEntry, language: string): Promise<PlayableStory> {
        await saveStore().readProgress(entry.id)
        return library().open(entry.id, profileId(), language)
    }

    async function show(entry: LibraryEntry, view: 'map' | 'gallery') {
        try {
            dependencies.show(await open(entry, languageOf(entry)), view)
        } catch (error) {
            status.fail({ kind: 'cannotOpen', game: entry, error })
        }
    }

    /** Starting over a game with an autosave asks first, as the autosave is replaced. */
    function startOver(entry: LibraryEntry, hasAutosave: boolean) {
        if (hasAutosave && questions.questionFor(entry.id) === null) {
            questions.ask(entry.id, 'restart')
            return
        }
        void play(entry, null)
    }

    /** Erases one game's saves, or its progress, or both. The game stays installed. */
    function eraseGameData(entry: LibraryEntry, erased: ErasedData) {
        dependencies.withPin(() => eraseGameDataNow(entry, erased))
    }

    async function eraseGameDataNow(entry: LibraryEntry, erased: ErasedData) {
        questions.cancelQuestion()

        try {
            await saveStore().eraseGame(entry.id, erased)
            status.tell({ kind: 'erasedGameData', game: entry, erased })
        } catch (error) {
            status.fail({ kind: 'failed', error })
        }
        await refresh()
    }

    async function remove(entry: LibraryEntry) {
        questions.cancelQuestion()

        try {
            await library().remove(entry.id, profileId())
            status.tell({ kind: 'removed', game: entry })
            dependencies.removed(entry)
        } catch (error) {
            status.fail({ kind: 'failed', error })
        }
        await refresh()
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
        questions.askEraseAll(false)
        questions.cancelQuestion()

        try {
            await library().removeAll(profileId())

            if (withSaves) {
                await saveStore().eraseAll()
            }
            status.tell({ kind: 'erasedAll', withSaves })
        } catch (error) {
            status.fail({ kind: 'failed', error })
        }
        await refresh()
    }

    return {
        entries,
        progressByGame: shallowReadonly(progressByGame),
        cards,
        isLoaded: shallowReadonly(isLoaded),
        refresh,
        pickLanguage,
        play,
        show,
        startOver,
        eraseGameData,
        remove,
        eraseAll,
    }
}
