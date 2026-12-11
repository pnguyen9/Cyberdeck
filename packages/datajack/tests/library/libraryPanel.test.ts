import { required } from '@cyberdeck/core'
import { afterEach, describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { describeSampleReport, libraryMessages } from '../../src/i18n/libraryMessages'
import type { SampleIndexEntry } from '@cyberdeck/stage'
import type { InstallOutcome, LibraryEntry } from '../../src/library/gameLibrary'
import { SampleNotLoaded } from '../../src/library/sampleShelf'
import { useLibraryPanel, type CardKey } from '../../src/library/useLibraryPanel'
import { useSampleShelf } from '../../src/library/useSampleShelf'
import { fakeScreen, libraryOver, ME, settle, someGame } from './libraryHarness'

afterEach(stopScopes)

/** A key pressed on a card, noting whether the presenter took it from the browser. */
function key(name: string, modifiers: Partial<Pick<CardKey, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>> = {}) {
    const pressed = { key: name, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...modifiers, isTaken: false }

    return { ...pressed, preventDefault: () => { pressed.isTaken = true }, pressed }
}

/** Four games, in a grid of three columns. */
async function fourGames() {
    const games = ['One', 'Two', 'Three', 'Four'].map(name => someGame(name))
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
        expect(openGames.has(ME)).toBe(false)
    })

    it('opens back on the card left unfolded, and focuses it', async () => {
        const { games, ids, openGames } = await fourGames()

        openGames.set(ME, ids[2] ?? '')
        const { screen, focused } = fakeScreen()
        const panel = inScope(() => useLibraryPanel({ games, profileId: () => ME, openGames, screen }))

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
        const { games, panel, ids, focused } = await fourGames()

        panel.toggleGame(ids[0] ?? '')
        games.ask(ids[0] ?? '', 'remove')
        await settle()
        expect(focused).toEqual(['cancel'])
        await panel.cancelQuestion()
        expect(games.confirming.value).toBeNull()
        expect(focused).toEqual(['cancel', 'asking:remove'])
    })

    it('cancels the question with Escape, else folds the panel and focuses its card', async () => {
        const { games, panel, ids, focused } = await fourGames()

        panel.foldPanel()
        expect(focused).toEqual([])
        panel.toggleGame(ids[0] ?? '')
        games.ask(ids[0] ?? '', 'erase')
        panel.foldPanel()
        await settle()
        expect(games.confirming.value).toBeNull()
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

    it('shows a game\'s credits, and hides them', async () => {
        const { panel, ids } = await fourGames()

        panel.toggleCredits(ids[0] ?? '')
        expect(panel.shownCredits.value).toBe(ids[0])
        panel.toggleCredits(ids[0] ?? '')
        expect(panel.shownCredits.value).toBeNull()
    })
})

describe('the shelf of samples', () => {
    const sample: SampleIndexEntry = { id: 'knee-deep', name: 'Knee Deep', description: '', hash: 'new', script: 'knee-deep.js', cover: null }
    const outcome: InstallOutcome = {
        gameName: 'Knee Deep', release: '1.0', isNewGame: true, addedChapters: [], updatedChapters: [], wasOlder: false,
    }

    function shelfOver(install: () => Promise<InstallOutcome>, isOnHost = false) {
        const record = { installed: {} as Record<string, string> }
        const checks: string[] = []
        const refreshed: string[] = []
        const { screen, focused } = fakeScreen()
        const shelf = inScope(() => useSampleShelf({
            samples: [sample],
            entries: shallowRef<LibraryEntry[]>([]),
            install,
            installed: () => record.installed,
            newVersion: { isOnHost: () => isOnHost, check: () => checks.push('checked') },
            refresh: () => {
                refreshed.push('refreshed')
                return Promise.resolve()
            },
            screen,
        }))

        return { shelf, record, checks, refreshed, focused }
    }

    it('adds a sample, telling what was installed by its card, and focusing it', async () => {
        const { shelf, record, refreshed, focused } = shelfOver(() => {
            record.installed = { [sample.id]: sample.hash }
            return Promise.resolve(outcome)
        })

        expect(shelf.shelf.value.map(shelved => shelved.state)).toEqual(['add'])
        const adding = shelf.add(sample)

        expect(shelf.loadingSampleId.value).toBe(sample.id)
        await adding
        expect(shelf.loadingSampleId.value).toBeNull()
        const report = shelf.report.value

        expect(report === null ? null : describeSampleReport(report, libraryMessages.en, String)).toBe('Knee Deep 1.0 installed.')
        expect(refreshed).toEqual(['refreshed'])
        expect(focused).toEqual([`report:${sample.id}`])
    })

    it('asks the host for a new version when a sample cannot be loaded from it', async () => {
        const fromHost = shelfOver(() => Promise.reject(new SampleNotLoaded('offline')), true)

        await fromHost.shelf.add(sample)
        expect(fromHost.shelf.report.value).toEqual({ kind: 'notLoaded', sampleId: sample.id, sampleName: 'Knee Deep', isOnHost: true })
        expect(fromHost.checks).toEqual(['checked'])
        const fromFile = shelfOver(() => Promise.reject(new SampleNotLoaded('offline')))

        await fromFile.shelf.add(sample)
        expect(fromFile.checks).toEqual([])
        const broken = shelfOver(() => Promise.reject(new Error('broken')), true)

        await broken.shelf.add(sample)
        expect(broken.shelf.report.value).toMatchObject({ kind: 'failed', sampleId: sample.id })
        expect(broken.checks).toEqual([])
    })
})
