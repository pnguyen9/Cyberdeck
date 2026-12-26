import { required } from '@cyberdeck/core'
import { afterEach, describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { sampleGameId, type HowItRuns, type Locale, type SampleIndexEntry, type SampleLoader } from '@cyberdeck/stage'
import { messagesIn } from '../../src/i18n/messages'
import { SAVE_FILE_EXTENSION } from '../../shared/saveFiles'
import type { InstallOutcome, LibraryEntry } from '../../src/model/gameLibrary'
import { createSampleRecord } from '../../src/library/sampleRecord'
import { useLibraryPanel, type CardKey } from '../../src/library/useLibraryPanel'
import { useSampleShelf } from '../../src/library/useSampleShelf'
import { memoryStorage } from '../memoryStorage'
import { errorText, fakeScreen, libraryOver, ME, settle, someGame } from './libraryHarness'

afterEach(stopScopes)

/** A key pressed on a card, noting whether the presenter took it from the browser. */
function key(name: string, modifiers: Partial<Pick<CardKey, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>> = {}) {
    const pressed = { key: name, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...modifiers, isTaken: false }

    return { ...pressed, preventDefault: () => { pressed.isTaken = true }, pressed }
}

/** Four games, in a grid of three columns, named in the order the library sorts them. */
async function fourGames() {
    const games = ['Alpha', 'Bravo', 'Charlie', 'Delta'].map(name => someGame(name))
    const library = await libraryOver(games)
    const ids = games.map(game => game.entry.id)

    return { ...library, gameList: games, ids }
}

describe('the library\'s panel', () => {
    it('unfolds a card, and folds it when clicked again, remembering it for the profile', async () => {
        const { panel, ids, openGames } = await fourGames()

        panel.toggleGame(ids[1] ?? '')
        expect(panel.openIndex.value).toBe(1)
        expect(panel.selectedIndex.value).toBe(1)
        await settle()
        expect(openGames.get(ME)).toBe(ids[1])
        panel.toggleGame(ids[1] ?? '')
        expect(panel.openIndex.value).toBe(-1)
        await settle()
        expect(openGames.get(ME)).toBeNull()
    })

    it('opens back on the card left unfolded, and focuses it', async () => {
        const { games, questions, ids, openGames } = await fourGames()

        openGames.remember(ME, ids[2] ?? '')
        const { screen, focused } = fakeScreen()
        const panel = inScope(() => useLibraryPanel({
            games,
            questions,
            profileId: () => ME,
            openGames,
            screen,
            locale: () => 'en',
            messages: () => messagesIn('en').library,
        }))

        await panel.start()
        expect(panel.openIndex.value).toBe(2)
        expect(focused).toEqual([`card:${ids[2] ?? ''}`])
    })

    it('moves between cards by rows of the grid\'s columns, leaving keys with modifiers alone', async () => {
        const { panel, ids, focused } = await fourGames()
        const down = key('ArrowDown')

        panel.moveBetweenCards(down, 0)
        expect(down.pressed.isTaken).toBe(true)
        expect(focused).toEqual([`card:${ids[3] ?? ''}`])
        expect(panel.selectedIndex.value).toBe(3)
        const shifted = key('ArrowRight', { shiftKey: true })

        panel.moveBetweenCards(shifted, 0)
        const other = key('a')

        panel.moveBetweenCards(other, 0)
        expect([shifted.pressed.isTaken, other.pressed.isTaken]).toEqual([false, false])
        expect(focused).toHaveLength(1)
    })

    it('focuses a question\'s Cancel, and the button that asked it once cancelled', async () => {
        const { questions, panel, ids, focused } = await fourGames()

        panel.toggleGame(ids[0] ?? '')
        questions.ask(ids[0] ?? '', 'remove')
        await settle()
        expect(focused).toEqual(['cancel'])
        await panel.cancelQuestion()
        expect(questions.confirming.value).toBeNull()
        expect(focused).toEqual(['cancel', 'asking:remove'])
    })

    it('cancels the question with Escape, else folds the panel and focuses its card', async () => {
        const { questions, panel, ids, focused } = await fourGames()

        panel.foldPanel()
        expect(focused).toEqual([])
        panel.toggleGame(ids[0] ?? '')
        questions.ask(ids[0] ?? '', 'erase')
        panel.foldPanel()
        await settle()
        expect(questions.confirming.value).toBeNull()
        expect(panel.openIndex.value).toBe(0)
        panel.foldPanel()
        expect(panel.openIndex.value).toBe(-1)
        expect(focused.at(-1)).toBe(`card:${ids[0] ?? ''}`)
    })

    it('folds a game removed, focusing the card in its place, or the one before at the end', async () => {
        const { panel, gameList, ids, focused } = await fourGames()

        panel.toggleGame(ids[1] ?? '')
        await panel.remove(required(gameList[1], 'second game').entry)
        expect(panel.openIndex.value).toBe(-1)
        expect(focused.at(-1)).toBe(`card:${ids[2] ?? ''}`)
        await panel.remove(required(gameList[3], 'fourth game').entry)
        expect(focused.at(-1)).toBe(`card:${ids[2] ?? ''}`)
        expect(panel.selectedIndex.value).toBe(1)
    })

    it('words the open panel, with the question its game waits for', async () => {
        const { questions, panel, ids } = await fourGames()
        const words = messagesIn('en').library

        expect(panel.panelText.value).toBeNull()
        panel.toggleGame(ids[1] ?? '')
        expect(panel.panelText.value).toEqual({
            chapters: words.chapterCount({ count: 1 }),
            asked: null,
            eraseChoices: [
                { label: words.eraseProgress, erased: { saves: false, progress: true } },
                { label: words.eraseSaves, erased: { saves: true, progress: false } },
                { label: words.eraseBoth, erased: { saves: true, progress: true } },
            ],
            startLabel: words.play,
            progressFileName: words.progressFileName({ gameName: 'Bravo', extension: SAVE_FILE_EXTENSION }),
        })
        questions.ask(ids[0] ?? '', 'remove')
        expect(panel.panelText.value?.asked).toBeNull()
        questions.ask(ids[1] ?? '', 'erase')
        expect(panel.panelText.value?.asked).toEqual({ action: 'erase', text: words.confirmEraseGame({ gameName: 'Bravo' }) })
    })

    it('shows a game\'s credits, and hides them', async () => {
        const { panel, ids } = await fourGames()

        panel.toggleCredits(ids[0] ?? '')
        expect(panel.shownCredits.value).toBe(ids[0])
        panel.toggleCredits(ids[0] ?? '')
        expect(panel.shownCredits.value).toBeNull()
    })
})

describe('the shelf of samples', () => {
    const sample: SampleIndexEntry = {
        id: 'knee-deep',
        name: 'Knee Deep',
        description: '',
        inLanguages: { fr: { description: 'En français.' } },
        hash: 'new',
        script: 'knee-deep.js',
        cover: null,
    }
    const outcome: InstallOutcome = {
        gameId: 'knee-deep', game: { name: 'Knee Deep' }, release: '1.0', isNewGame: true, addedChapters: [], updatedChapters: [], wasOlder: false,
    }

    /** The shelf over a library that installs with `install`, samples loaded by `loadSample`, Datajack running as `howItRuns` in `locale`. */
    function shelfOver(
        install: () => Promise<InstallOutcome>,
        options: { loadSample?: SampleLoader; howItRuns?: HowItRuns | null; locale?: Locale } = {},
    ) {
        const storage = memoryStorage()
        const record = createSampleRecord(() => storage)
        const entries = shallowRef<LibraryEntry[]>([])
        const isLoaded = shallowRef(true)
        const checks: string[] = []
        const refreshed: string[] = []
        const { screen, focused } = fakeScreen()
        const howItRuns = options.howItRuns === undefined ? 'files' : options.howItRuns
        const shelf = inScope(() => useSampleShelf({
            samples: [sample],
            entries,
            isLoaded,
            library: () => ({ install }),
            record,
            loadSample: options.loadSample ?? (() => Promise.resolve(new Uint8Array([1]))),
            profileId: () => ME,
            about: howItRuns === null ? null : { howItRuns, recheckNewVersion: () => checks.push('checked') },
            messages: () => messagesIn(options.locale ?? 'en').library,
            locale: () => options.locale ?? 'en',
            describeError: errorText,
            refresh: () => {
                refreshed.push('refreshed')
                return Promise.resolve()
            },
            screen,
        }))

        return { shelf, record, entries, isLoaded, checks, refreshed, focused }
    }

    it('waits for the library to be read before saying where the samples stand, one installed never offered meanwhile', () => {
        const { shelf, record, entries, isLoaded } = shelfOver(() => Promise.resolve(outcome))

        isLoaded.value = false
        expect(shelf.shelf.value).toEqual([])
        record.write(ME, sample.id, sample.hash)
        entries.value = [{ ...someGame('Knee Deep').entry, id: sampleGameId(sample.id) }]
        isLoaded.value = true
        expect(shelf.shelf.value.map(({ state }) => state)).toEqual(['update'])
    })

    it('adds a sample, noting what it installed, telling it by its card, and focusing it', async () => {
        const { shelf, record, entries, refreshed, focused } = shelfOver(() => {
            entries.value = [someGame('Knee Deep').entry].map(entry => ({ ...entry, id: sampleGameId(sample.id) }))
            return Promise.resolve(outcome)
        })

        expect(shelf.shelf.value.map(shelved => [shelved.state, shelved.buttonLabel])).toEqual([['add', messagesIn('en').library.addToLibrary]])
        const adding = shelf.add(sample)

        expect(shelf.loadingSampleId.value).toBe(sample.id)
        expect(shelf.shelf.value.map(shelved => shelved.buttonLabel)).toEqual([messagesIn('en').library.installing])
        await adding
        expect(shelf.loadingSampleId.value).toBeNull()
        expect(record.read(ME)).toEqual({ [sample.id]: sample.hash })
        expect(shelf.shelf.value.map(shelved => shelved.state)).toEqual(['inLibrary'])
        expect(shelf.shownReport.value).toEqual({ sampleId: sample.id, text: 'Knee Deep 1.0 installed.', isError: false, notLoaded: false })
        expect(refreshed).toEqual(['refreshed'])
        expect(focused).toEqual([`report:${sample.id}`])
    })

    it('names the sample it added in Datajack\'s language', async () => {
        const game = { name: 'The Candlewick Undercroft', inLanguages: { fr: { name: 'Les Caves de la ruelle des Mèches' } } }
        const { shelf } = shelfOver(() => Promise.resolve({ ...outcome, game }), { locale: 'fr' })

        await shelf.add(sample)
        expect(shelf.shownReport.value?.text).toBe('Le jeu Les Caves de la ruelle des Mèches 1.0 est installé.')
    })

    it('describes each sample in Datajack\'s language, in English where it has no words in that language', () => {
        const descriptions = (locale: Locale = 'en') => shelfOver(() => Promise.resolve(outcome), { locale }).shelf.shelf.value
            .map(shelved => shelved.sample.description)

        expect(descriptions('fr')).toEqual(['En français.'])
        expect(descriptions()).toEqual([''])
    })

    it('offers the update again after an archive older than the library\'s, which only added what was missing', async () => {
        const { shelf, record } = shelfOver(() => Promise.resolve({ ...outcome, isNewGame: false, wasOlder: true }))

        await shelf.add(sample)
        expect(record.read(ME)).toEqual({})
        expect(shelf.shelf.value.map(shelved => shelved.buttonLabel)).toEqual([messagesIn('en').library.addToLibrary])
    })

    it('words its button as an update for a sample in the library without the content built in', () => {
        const { shelf, entries } = shelfOver(() => Promise.resolve(outcome))

        entries.value = [{ ...someGame('Knee Deep').entry, id: sampleGameId(sample.id) }]
        expect(shelf.shelf.value.map(shelved => [shelved.state, shelved.buttonLabel])).toEqual([['update', messagesIn('en').library.updateSample]])
    })

    it('asks the host for a new version when a sample cannot be loaded from it', async () => {
        const notLoaded: SampleLoader = () => Promise.reject(new Error('offline'))
        const fromHost = shelfOver(() => Promise.resolve(outcome), { loadSample: notLoaded, howItRuns: 'web' })

        await fromHost.shelf.add(sample)
        expect(fromHost.shelf.report.value).toEqual({ kind: 'notLoaded', sampleId: sample.id, sample, isOnHost: true })
        expect(fromHost.shelf.shownReport.value).toMatchObject({ isError: true, notLoaded: true })
        expect(fromHost.checks).toEqual(['checked'])

        for (const howItRuns of ['files', 'desktop', null] as const) {
            const elsewhere = shelfOver(() => Promise.resolve(outcome), { loadSample: notLoaded, howItRuns })

            await elsewhere.shelf.add(sample)
            expect(elsewhere.shelf.report.value).toMatchObject({ kind: 'notLoaded', isOnHost: false })
            expect(elsewhere.checks).toEqual([])
        }
    })

    it('tells why a sample loaded could not be installed, without asking for a new version', async () => {
        const broken = shelfOver(() => Promise.reject(new Error('broken')), { howItRuns: 'web' })

        await broken.shelf.add(sample)
        expect(broken.shelf.report.value).toMatchObject({ kind: 'failed', sampleId: sample.id })
        expect(broken.shelf.shownReport.value).toEqual({ sampleId: sample.id, text: 'broken', isError: true, notLoaded: false })
        expect(broken.checks).toEqual([])
        expect(broken.focused).toEqual([`report:${sample.id}`])
    })
})
