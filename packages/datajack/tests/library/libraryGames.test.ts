import type { PlayableStory, SaveData } from '@cyberdeck/core'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { describeLibraryStatus } from '../../src/i18n/librarySentences'
import { messagesIn } from '../../src/i18n/messages'
import { droppedSave, gameLanguage, libraryCard, readSaveOrProgress, resumeLanguage } from '../../src/library/libraryCards'
import { useLibraryGames } from '../../src/library/useLibraryGames'
import { useLibraryQuestions } from '../../src/library/useLibraryQuestions'
import { useLibraryStatus } from '../../src/library/useLibraryStatus'
import { errorText, fakeLibrary, ME, memorySaveStore, settle, someGame, type SomeGame } from './libraryHarness'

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
    const games = inScope(() => useLibraryGames({
        library: () => fake.library,
        saveStore: () => saveStore.value,
        profileId: () => ME,
        locale: () => 'en',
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
    return { ...fake, games, status, questions, saveStore, played, shown, enterPin }
}

describe('saves and progress read from files', () => {
    it('tells a save from a game\'s progress, and from anything else', () => {
        const game = someGame('The Letter')
        const save = game.save()

        expect(readSaveOrProgress(JSON.stringify(save))).toEqual({ save })
        expect(readSaveOrProgress(JSON.stringify(game.emptyProgress()))).toEqual({ progress: game.emptyProgress() })
        expect(readSaveOrProgress('{"something": "else"}')).toBeNull()
        expect(readSaveOrProgress('not JSON')).toBeNull()
    })

    it('opens the first save of files dropped, by its name', () => {
        expect(droppedSave([{ name: 'game.zip' }, { name: 'Save.JSON' }, { name: 'other.json' }])).toEqual({ name: 'Save.JSON' })
        expect(droppedSave([{ name: 'game.zip' }])).toBeUndefined()
    })
})

describe('a game\'s language and card', () => {
    const entry = someGame('The Letter', ['en-GB', 'fr', 'de']).entry

    it('plays in the language kept for the game, else Datajack\'s own, else the story\'s first', () => {
        expect(gameLanguage(entry, 'de', 'fr')).toBe('de')
        expect(gameLanguage(entry, 'it', 'fr')).toBe('fr')
        expect(gameLanguage(entry, undefined, 'en')).toBe('en-GB')
        expect(gameLanguage(entry, undefined, 'ja')).toBe('en-GB')
        expect(gameLanguage({ languages: [] }, undefined, 'ja')).toBe('ja')
    })

    it('resumes a save in its own language, when the game still has it', () => {
        const game = someGame('The Letter', ['en-GB', 'fr', 'de'])

        expect(resumeLanguage(entry, game.save('de'), 'fr')).toBe('de')
        expect(resumeLanguage(entry, game.save('it'), 'fr')).toBe('fr')
        expect(resumeLanguage(entry, null, 'fr')).toBe('fr')
    })

    it('counts the chapters installed and listed, and names those missing that their author shows', () => {
        const chapters = [
            { id: 'one', title: 'One', included: true },
            { id: 'two', title: 'Two', included: false },
            { id: 'three', title: null, included: false },
            { id: 'four', title: 'Four', included: false, listed: false as const },
        ]
        const progress = { ...someGame('The Letter').emptyProgress(), endingIds: ['end'], illustrationIds: ['first', 'second'] }
        const card = libraryCard({ ...entry, chapters }, null, progress, 'fr')

        expect(card).toMatchObject({
            installedCount: 1, listedCount: 3, missing: ['Two', 'Four'], hasMap: false, endingsReached: 1, illustrationsSeen: 2, language: 'fr',
        })
        expect(card.languageNames.map(language => language.code)).toEqual(['en-GB', 'fr', 'de'])
    })
})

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

    it('puts back the language before, and tells, when the progress cannot keep the one picked', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])

        await library.games.pickLanguage(letter.entry, 'fr')
        library.saveStore.value = { ...library.saveStore.value, writeProgress: () => Promise.resolve(false) }
        await settle()
        await library.games.pickLanguage(letter.entry, 'en')
        expect(library.games.cards.value[0]?.language).toBe('fr')
        expect(library.status.problem.value).toEqual({ kind: 'progressNotWritten', gameName: 'The Letter' })
    })

    it('forgets the language picked for a game without progress when its writing is refused', async () => {
        const letter = someGame('The Letter')
        const library = await gamesOver([letter])

        library.saveStore.value = { ...library.saveStore.value, writeProgress: () => Promise.reject(new Error('storage blocked')) }
        await settle()
        await library.games.pickLanguage(letter.entry, 'fr')
        expect(library.games.progressByGame.value.has(letter.entry.id)).toBe(false)
        expect(library.games.cards.value[0]?.language).toBe('en')
        expect(library.status.problem.value).toEqual({ kind: 'progressNotWritten', gameName: 'The Letter' })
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
        expect(library.status.status.value).toEqual({ kind: 'erasedGameData', gameName: 'The Letter', erased: { saves: false, progress: true } })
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
