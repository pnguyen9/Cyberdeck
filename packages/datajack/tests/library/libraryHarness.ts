import {
    countingEnvironment,
    createProject,
    emptyProgressOf,
    importText,
    storeImport,
    StoryRuntime,
    toSave,
    type PlayableStory,
    type SaveData,
} from '@cyberdeck/core'
import { createStorageSaveStore, type SaveStore } from '@cyberdeck/stage'
import { nextTick, shallowRef } from 'vue'
import { createFakeTimers, inScope } from '@cyberdeck/stage/testing'
import { libraryMessages } from '../../src/i18n/libraryMessages'
import type { GameLibrary, InstallOutcome, LibraryEntry } from '../../src/library/gameLibrary'
import type { LibraryScreen } from '../../src/library/libraryScreen'
import { createOpenGameMemory } from '../../src/library/openGameMemory'
import { createSampleRecord } from '../../src/library/sampleShelf'
import type { LibraryFile } from '../../src/library/useLibraryGames'
import { useLibraryScreen } from '../../src/library/useLibraryScreen'
import { memoryStorage } from '../memoryStorage'

const monospaceLayout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

/** An error as the tests word it: its message. */
export const errorText = (error: unknown) => error instanceof Error ? error.message : String(error)

/** The profile whose library is shown. */
export const ME = 'sam'

/** A one-page game, playable, with its library entry: in English and French unless told otherwise. */
export function someGame(name: string, languages: readonly string[] = ['en', 'fr']) {
    // Identifiers after the game's name, so that two games are told apart.
    const environment = countingEnvironment({ idPrefix: name })
    const stored = storeImport(
        importText('Hello.', { layout: monospaceLayout, locale: 'en' }),
        createProject({ name, locale: 'en' }, environment),
        { fileName: null },
        environment,
    )
    const story: PlayableStory = { project: stored.project, chapters: stored.chapters, assetUrls: new Map<string, string>() }
    const entry: LibraryEntry = {
        id: stored.project.id,
        name,
        release: '1.0',
        description: '',
        credits: '',
        coverUrl: null,
        endingCount: 0,
        illustrationCount: 0,
        chapters: [{ id: 'one', title: 'One', included: true }],
        languages,
    }

    /** A save of the game at its first page, played in the language given. */
    function save(language?: string): SaveData {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        const made = toSave(story, runtime.exportState(), '2026-12-09T08:00:00.000Z')

        return language === undefined ? made : { ...made, language }
    }
    return { story, entry, save, emptyProgress: () => emptyProgressOf({ id: entry.id, name }) }
}

export type SomeGame = ReturnType<typeof someGame>

/** An archive as the fake library reads it: the game it installs, or an error to throw. */
export function archiveOf(game: SomeGame | Error, fileName = 'game.zip'): LibraryFile {
    const bytes = new TextEncoder().encode(game instanceof Error ? `fail:${game.message}` : `game:${game.entry.id}`)

    return { name: fileName, text: () => Promise.resolve(''), arrayBuffer: () => Promise.resolve(bytes.buffer) }
}

/** A file holding the text given, such as a save as JSON. */
export function textFile(name: string, text: string): LibraryFile {
    return { name, text: () => Promise.resolve(text), arrayBuffer: () => Promise.resolve(new TextEncoder().encode(text).buffer) }
}

/** A library held in memory for one profile, which installs the games archives name and opens them. */
export function fakeLibrary(known: readonly SomeGame[]) {
    const installed: SomeGame[] = []
    const opened: { gameId: string; language: string | null }[] = []
    const library: Pick<GameLibrary, 'list' | 'install' | 'open' | 'remove' | 'removeAll'> = {
        list: () => Promise.resolve(installed.map(game => game.entry)),
        install(bytes) {
            const content = new TextDecoder().decode(bytes)

            if (content.startsWith('fail:')) {
                return Promise.reject(new Error(content.slice('fail:'.length)))
            }
            const game = known.find(candidate => `game:${candidate.entry.id}` === content)

            if (game === undefined) {
                return Promise.reject(new Error('unknown'))
            }
            const isNewGame = !installed.includes(game)

            if (isNewGame) {
                installed.push(game)
            }
            const outcome: InstallOutcome = {
                gameName: game.entry.name, release: '1.0', isNewGame, addedChapters: [], updatedChapters: [], wasOlder: false,
            }

            return Promise.resolve(outcome)
        },
        open(gameId, _profileId, language = null) {
            opened.push({ gameId, language })
            const game = installed.find(candidate => candidate.entry.id === gameId)

            return game === undefined ? Promise.reject(new Error('not installed')) : Promise.resolve(game.story)
        },
        remove(gameId) {
            installed.splice(installed.findIndex(game => game.entry.id === gameId), 1)
            return Promise.resolve()
        },
        removeAll() {
            installed.splice(0)
            return Promise.resolve()
        },
    }

    return { library, installed, opened }
}

/** A save store kept in memory, as the browser's storage keeps it. */
export function memorySaveStore(): SaveStore {
    const storage = memoryStorage()

    return createStorageSaveStore(() => storage, 'test:')
}

/** The screen's focus, as the presenters move it, and the grid's columns. */
export function fakeScreen(columns = 3) {
    const focused: string[] = []
    const screen: LibraryScreen = {
        focusCard: gameId => focused.push(`card:${gameId}`),
        focusCancel: () => focused.push('cancel'),
        focusAsking: action => focused.push(`asking:${action}`),
        focusSampleReport: sampleId => focused.push(`report:${sampleId}`),
        columnCount: () => columns,
    }

    return { screen, focused }
}

/** The library screen's presenters over a fake library, with the games given installed: its games and its panel. */
export async function libraryOver(known: readonly SomeGame[], options: { installed?: readonly SomeGame[]; locked?: boolean } = {}) {
    const fake = fakeLibrary(known)

    fake.installed.push(...options.installed ?? known)
    const saveStore = shallowRef(memorySaveStore())
    const timers = createFakeTimers()
    const played: { story: PlayableStory; resumeFrom: SaveData | null }[] = []
    const shown: { story: PlayableStory; view: 'map' | 'gallery' }[] = []
    /** Actions waiting for the profile's PIN, while it is locked. */
    const waitingForPin: (() => unknown)[] = []
    const urls = { made: [] as string[], freed: [] as string[] }
    /** The PIN dialogs opened, each answered with what it tells the player. */
    const pinDialogs: ((said: string | null) => void)[] = []
    const { screen, focused } = fakeScreen()
    const openGames = createOpenGameMemory()
    const sampleStorage = memoryStorage()
    const { games, panel, pin } = inScope(() => useLibraryScreen({
        library: () => fake.library,
        saveStore: () => saveStore.value,
        profileId: () => ME,
        locale: () => 'en',
        messages: () => libraryMessages.en,
        describeError: errorText,
        withPin: action => options.locked === true ? waitingForPin.push(action) : void action(),
        play: (story, resumeFrom) => played.push({ story, resumeFrom }),
        showMap: story => shown.push({ story, view: 'map' }),
        showGallery: story => shown.push({ story, view: 'gallery' }),
        files: {
            urlOf: json => {
                urls.made.push(json)
                return `blob:${String(urls.made.length)}`
            },
            free: url => urls.freed.push(url),
        },
        scheduler: timers.scheduler,
        isLocked: () => options.locked === true,
        managePin: then => pinDialogs.push(then),
        openGames,
        samples: [],
        sampleRecord: createSampleRecord(() => sampleStorage),
        loadSample: () => Promise.reject(new Error('no samples')),
        about: null,
        screen,
    }))

    await games.refresh()
    return { ...fake, games, panel, pin, pinDialogs, saveStore, timers, played, shown, waitingForPin, urls, focused, openGames }
}

/** Lets the promises started and the watchers they trigger run, as the page would between two events. */
export async function settle() {
    for (let round = 0; round < 20; round++) {
        await nextTick()
        await Promise.resolve()
    }
}
