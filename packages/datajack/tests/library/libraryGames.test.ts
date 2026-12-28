import type { PlayableStory, SaveData } from '@cyberdeck/core'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { describeLibraryStatus } from '../../src/i18n/librarySentences'
import { messagesIn } from '../../src/i18n/messages'
import { useLibraryGames } from '../../src/library/useLibraryGames'
import { useLibraryQuestions } from '../../src/library/useLibraryQuestions'
import { useLibraryStatus } from '../../src/library/useLibraryStatus'
import { errorText, fakeLibrary, ME, memoryOwnSettings, memorySaveStore, settle, someGame, type SomeGame } from './libraryHarness'

const text = messagesIn('en').library

afterEach(stopScopes)

/**
 * The library's games over a fake library, with the games given installed, reporting in their own
 * status line and asking their own questions. While `locked`, what waits for the PIN runs once
 * `enterPin` is called.
 */
async function gamesOver(known: readonly SomeGame[], options: { installed?: readonly SomeGame[]; locked?: boolean } = {}) {
    const fake = fakeLibrary(known)

    fake.installed.push(...options.installed ?? known)
    const saveStore = shallowRef(memorySaveStore())
    const played: { story: PlayableStory; resumeFrom: SaveData | null }[] = []
    const shown: { story: PlayableStory; view: 'map' | 'gallery' }[] = []
    const waitingForPin: (() => unknown)[] = []
    const status = useLibraryStatus({ messages: () => text, pinMessages: () => messagesIn('en').pin, locale: () => 'en', describeError: errorText })
    const questions = useLibraryQuestions()
    const ownSettings = memoryOwnSettings()
    const games = inScope(() => useLibraryGames({
        library: () => fake.library,
        saveStore: () => saveStore.value,
        profileId: () => ME,
        locale: () => 'en',
        ownSettings,
        removed: () => undefined,
        withPin: action => {
            if (options.locked === true) {
                waitingForPin.push(action)
            } else {
                action()
            }
        },
        play: (story, resumeFrom) => played.push({ story, resumeFrom }),
        show: (story, view) => shown.push({ story, view }),
        status,
        questions,
    }))

    /** The profile's PIN entered: what waited for it runs. */
    function enterPin() {
        for (const action of waitingForPin.splice(0)) {
            action()
        }
    }

    await games.refresh()
    return { ...fake, games, status, questions, ownSettings, saveStore, played, shown, enterPin }
}

describe('the library\'s games', () => {
    it('reads the games installed, their autosaves and their progress', async () => {
        const letter = someGame('The Letter')
        const harbour = someGame('Harbour')
        const library = await gamesOver([letter, harbour])

        expect(library.games.cards.value.map(card => card.autosave)).toEqual([null, null])
        await library.saveStore.value.write(letter.entry.id, 'auto', letter.save())
        await library.saveStore.value.writeProgress(harbour.entry.id, { ...harbour.emptyProgress(), language: 'fr' })
        await library.games.refresh()
        // The cards by name: Harbour, then The Letter.
        expect(library.games.cards.value.map(card => card.autosave?.game.id ?? null)).toEqual([null, letter.entry.id])
        expect(library.games.cards.value.map(card => card.language)).toEqual(['fr', 'en'])
        expect(library.games.isLoaded.value).toBe(true)
    })

    it('lists the games by name, as Datajack\'s language sorts words', async () => {
        const library = await gamesOver(['Zone', 'écho', 'Echo', 'abri'].map(name => someGame(name)))

        // Not by code units, which would put capitals first and accented letters last.
        expect(library.games.cards.value.map(card => card.entry.name)).toEqual(['abri', 'Echo', 'écho', 'Zone'])
    })

    it('reads the library again when another profile\'s saves come in', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])
        const other = memorySaveStore()

        await other.write(letter.entry.id, 'auto', letter.save())
        library.saveStore.value = other
        await nextTick()
        await settle()
        expect(library.games.cards.value[0]?.autosave).not.toBeNull()
    })

    it('tells a game that cannot be opened', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])

        library.installed.splice(0)
        await library.games.play(letter.entry, null)
        expect(library.status.problemText.value).toBe('Couldn’t open The Letter: not installed')
    })

    it('opens no game whose progress cannot be read, so that nothing is played over it', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])

        library.saveStore.value = { ...library.saveStore.value, readProgress: () => Promise.reject(new Error('progress not read')) }
        await library.games.play(letter.entry, null)
        await library.games.show(letter.entry, 'map')
        expect(library.played).toEqual([])
        expect(library.shown).toEqual([])
        expect(library.status.problemText.value).toBe('Couldn’t open The Letter: progress not read')
    })

    it('shows the other games\' progress, and tells of one that cannot be read', async () => {
        const letter = someGame('The Letter')
        const diary = someGame('The Diary')
        const library = await gamesOver([letter, diary])
        const store = library.saveStore.value

        await store.writeProgress(diary.entry.id, { ...diary.emptyProgress(), endingIds: ['home'] })
        library.saveStore.value = {
            ...store,
            readProgress: gameId => gameId === letter.entry.id ? Promise.reject(new Error('progress not read')) : store.readProgress(gameId),
        }
        await settle()
        expect([...library.games.progressByGame.value.keys()]).toEqual([diary.entry.id])
        expect(library.status.problem.value).toEqual({ kind: 'progressNotRead', game: expect.objectContaining({ name: 'The Letter' }) })
    })

    it('plays a save in the language it was played in', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])
        const save = letter.save('fr')

        await library.games.play(letter.entry, save)
        expect(library.played).toEqual([{ story: letter.story, resumeFrom: save }])
        expect(library.opened.at(-1)?.language).toBe('fr')
    })

    it('asks before starting over an autosave, and starts over once asked', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])

        library.games.startOver(letter.entry, true)
        expect(library.questions.confirming.value).toEqual({ gameId: letter.entry.id, action: 'restart' })
        library.games.startOver(letter.entry, true)
        await settle()
        expect(library.played).toEqual([{ story: letter.story, resumeFrom: null }])
        expect(library.questions.confirming.value).toBeNull()
    })
})

describe('the language picked for a game', () => {
    it('keeps the language picked for a game in its progress', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])

        await library.games.pickLanguage(letter.entry, 'fr')
        expect(library.games.cards.value[0]?.language).toBe('fr')
        expect((await library.saveStore.value.readProgress(letter.entry.id))?.language).toBe('fr')
        await library.games.show(letter.entry, 'gallery')
        expect(library.shown).toEqual([{ story: letter.story, view: 'gallery' }])
        expect(library.opened.at(-1)?.language).toBe('fr')
    })

    it('goes with settings of the game\'s own, and is left aside while the game follows the profile\'s', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])
        const shownLanguage = async () => {
            await library.games.refresh()
            return library.games.cards.value[0]?.language
        }

        await library.games.pickLanguage(letter.entry, 'fr')
        expect(library.ownSettings.hasOwn(letter.entry.id)).toBe(true)
        library.ownSettings.chooseOwn(letter.entry.id, false)
        expect(await shownLanguage()).toBe('en')
        expect(library.games.settingsAsked(letter.entry)).toMatchObject({ language: 'fr', profileLanguage: 'en' })
        library.ownSettings.chooseOwn(letter.entry.id, true)
        expect(await shownLanguage()).toBe('fr')
    })

    it('shows the last of two picked at once, though the first could not be kept', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])
        const store = library.saveStore.value
        let writes = 0

        library.saveStore.value = {
            ...store,
            writeProgress: (gameId, progress) => writes++ === 0 ? Promise.resolve(false) : store.writeProgress(gameId, progress),
        }
        await settle()
        await Promise.all([library.games.pickLanguage(letter.entry, 'en'), library.games.pickLanguage(letter.entry, 'fr')])
        expect(library.games.cards.value[0]?.language).toBe('fr')
        expect(library.ownSettings.hasOwn(letter.entry.id)).toBe(true)
    })

    it('counts one picked by an earlier version, only while the game still has it, and leaves out one set aside', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])
        const keep = async (language: string) => {
            await library.saveStore.value.writeProgress(letter.entry.id, { ...letter.emptyProgress(), language })
            await library.games.refresh()
        }

        await keep('it')
        expect(library.ownSettings.hasOwn(letter.entry.id)).toBe(false)
        await keep('fr')
        expect(library.ownSettings.hasOwn(letter.entry.id)).toBe(true)
        expect(library.games.progressFollowed.value.get(letter.entry.id)?.language).toBe('fr')
        library.ownSettings.chooseOwn(letter.entry.id, false)
        await library.games.refresh()
        expect(library.games.progressFollowed.value.get(letter.entry.id)?.language).toBeUndefined()
    })

    it('gives nothing to the games of a profile chosen while the last one\'s progress was read', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])
        let finishReading: (progress: ReturnType<typeof letter.emptyProgress>) => void = () => undefined
        const reading = new Promise<ReturnType<typeof letter.emptyProgress>>(resolve => {
            finishReading = resolve
        })

        library.saveStore.value = { ...library.saveStore.value, readProgress: () => reading }
        const refreshing = library.games.refresh()

        library.saveStore.value = memorySaveStore()
        finishReading({ ...letter.emptyProgress(), language: 'fr' })
        await refreshing
        await settle()
        expect(library.ownSettings.hasOwn(letter.entry.id)).toBe(false)
    })

    it('puts back the language before, and tells, when the progress cannot keep the one picked', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])

        await library.games.pickLanguage(letter.entry, 'fr')
        library.saveStore.value = { ...library.saveStore.value, writeProgress: () => Promise.resolve(false) }
        await settle()
        await library.games.pickLanguage(letter.entry, 'en')
        expect(library.games.cards.value[0]?.language).toBe('fr')
        expect(library.status.problem.value).toEqual({ kind: 'progressNotWritten', game: expect.objectContaining({ name: 'The Letter' }) })
    })

    it('forgets the language picked for a game without progress when its writing is refused', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])

        library.saveStore.value = { ...library.saveStore.value, writeProgress: () => Promise.reject(new Error('storage blocked')) }
        await settle()
        await library.games.pickLanguage(letter.entry, 'fr')
        expect(library.games.progressByGame.value.has(letter.entry.id)).toBe(false)
        expect(library.games.cards.value[0]?.language).toBe('en')
        expect(library.ownSettings.hasOwn(letter.entry.id)).toBe(false)
        expect(library.status.problem.value).toEqual({ kind: 'progressNotWritten', game: expect.objectContaining({ name: 'The Letter' }) })
    })

    it('keeps the progress it could not read as it was when a language is picked', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])
        const store = library.saveStore.value

        await store.writeProgress(letter.entry.id, { ...letter.emptyProgress(), endingIds: ['home'] })
        library.saveStore.value = { ...store, readProgress: () => Promise.reject(new Error('progress not read')) }
        await settle()
        await library.games.pickLanguage(letter.entry, 'fr')
        expect(library.games.progressByGame.value.has(letter.entry.id)).toBe(false)
        expect(library.status.problem.value).toEqual({ kind: 'progressNotRead', game: expect.objectContaining({ name: 'The Letter' }) })
        expect(await store.readProgress(letter.entry.id)).toMatchObject({ endingIds: ['home'] })
    })
})

describe('erasing and removing the library\'s games', () => {
    it('erases a game\'s data once the profile\'s PIN is entered', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter], { locked: true })

        await library.saveStore.value.writeProgress(letter.entry.id, letter.emptyProgress())
        library.questions.ask(letter.entry.id, 'erase')
        library.games.eraseGameData(letter.entry, { saves: false, progress: true })
        expect(await library.saveStore.value.readProgress(letter.entry.id)).not.toBeNull()
        library.enterPin()
        await settle()
        expect(await library.saveStore.value.readProgress(letter.entry.id)).toBeNull()
        expect(library.status.status.value)
            .toEqual({ kind: 'erasedGameData', game: expect.objectContaining({ name: 'The Letter' }), erased: { saves: false, progress: true } })
        expect(library.questions.confirming.value).toBeNull()
    })

    it('tells why a game\'s data could not be erased', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])

        library.saveStore.value = { ...library.saveStore.value, eraseGame: () => Promise.reject(new Error('storage blocked')) }
        await settle()
        library.questions.ask(letter.entry.id, 'erase')
        library.games.eraseGameData(letter.entry, { saves: true, progress: true })
        await settle()
        expect(library.status.problemText.value).toBe('storage blocked')
        expect(library.status.status.value).toBeNull()
        expect(library.questions.confirming.value).toBeNull()
    })

    it('tells why a game could not be removed, and keeps it listed', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])

        library.library.remove = () => Promise.reject(new Error('folder locked'))
        library.questions.ask(letter.entry.id, 'remove')
        await library.games.remove(letter.entry)
        expect(library.status.problemText.value).toBe('folder locked')
        expect(library.status.status.value).toBeNull()
        expect(library.questions.confirming.value).toBeNull()
        expect(library.games.entries.value).toEqual([letter.entry])
    })

    it('empties the library, and erases the saves only with the PIN', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter], { locked: true })

        await library.saveStore.value.write(letter.entry.id, 'auto', letter.save())
        library.questions.askEraseAll(true)
        library.games.eraseAll(false)
        await settle()
        expect(library.games.entries.value).toEqual([])
        expect(library.questions.isConfirmingErase.value).toBe(false)
        expect(library.status.status.value).toEqual({ kind: 'erasedAll', withSaves: false })
        library.games.eraseAll(true)
        expect(await library.saveStore.value.read(letter.entry.id, 'auto')).not.toBeNull()
        library.enterPin()
        await settle()
        expect(await library.saveStore.value.read(letter.entry.id, 'auto')).toBeNull()
        expect(describeLibraryStatus({ kind: 'erasedAll', withSaves: true }, { text, pin: messagesIn('en').pin, locale: 'en' })).toBe(text.erasedWithSaves)
    })
})
