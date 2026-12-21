import {
    countingEnvironment,
    createGameArchive,
    createProject,
    dungeonsOf,
    importText,
    required,
    storeImport,
    StoryRuntime,
    type PlayableStory,
} from '@cyberdeck/core'
import { describe, expect, it, vi } from 'vitest'
import { GameLibrary } from '../../src/model/gameLibrary'
import { memoryLibraryStorage } from '../library/memoryLibraryStorage'

const monospaceLayout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

const ME = 'sam'

/**
 * A free prologue playing a scene of its own, and a paid act walking the cellar, whose mark plays the rats' scene. The
 * prologue's archive carries neither the cellar nor the rats.
 */
const STORY = [
    '[dungeon: Cellar]',
    '# # # # #',
    '# S . R #',
    '# # # D #',
    '# # # # #',
    '[end]',
    '[at R: play Rats, once]',
    '[at D: way out = Drain]',
    '# Prologue',
    '[play: Welcome]',
    'The prologue ends.',
    '# Act',
    '[walk: Cellar from S facing east]',
    'Out of the cellar.',
    '# Scene: Welcome',
    'Welcome.',
    '# Scene: Rats',
    'Rats!',
]

function buildGame() {
    const environment = countingEnvironment()
    const stored = storeImport(
        importText(STORY.join('\n'), { layout: monospaceLayout, locale: 'en' }),
        createProject({ name: 'Cellar', locale: 'en' }, environment),
        { fileName: null },
        environment,
    )
    const documents = [...stored.chapters, ...stored.scenes]
    const idOf = (title: string) => required(documents.find(document => document.title === title), title).id

    return {
        idOf,
        prologue: (exportedAt: string) => exportOf(['Prologue'], exportedAt),
        full: (exportedAt: string) => exportOf(['Prologue', 'Act'], exportedAt),
    }

    function exportOf(titles: string[], exportedAt: string) {
        return createGameArchive({
            project: stored.project,
            chapters: documents,
            includedChapterIds: titles.map(idOf),
            readAsset: () => Promise.resolve(new Uint8Array()),
            release: exportedAt,
            exportedAt: new Date(exportedAt),
        })
    }
}

/** What a player of the profile's copy has: the chapters and scenes by title, and the dungeons by name. */
function contentOf(story: PlayableStory): { documents: (string | null)[]; dungeons: string[] } {
    return { documents: story.chapters.map(document => document.title), dungeons: dungeonsOf(story.project).map(dungeon => dungeon.name) }
}

const WHOLE = { documents: ['Prologue', 'Act', 'Welcome', 'Rats'], dungeons: ['Cellar'] }

describe('installing a prologue and the whole game', () => {
    it('installs the prologue, then the whole game, then the prologue again, keeping all of it and its playthroughs', async () => {
        const game = buildGame()
        const idsChanged = vi.fn(() => Promise.resolve())
        const library = new GameLibrary(memoryLibraryStorage().storage, { idsChanged })

        await library.install(await game.prologue('2026-12-21'), ME)
        const gameId = required((await library.list(ME))[0], 'game').id

        expect(contentOf(await library.open(gameId, ME))).toEqual({ documents: ['Prologue', 'Welcome'], dungeons: [] })
        await library.install(await game.full('2026-12-22'), ME)
        expect(contentOf(await library.open(gameId, ME))).toEqual(WHOLE)
        await library.install(await game.prologue('2026-12-23'), ME)
        expect(contentOf(await library.open(gameId, ME))).toEqual(WHOLE)
        expect(idsChanged).not.toHaveBeenCalled()

        // The act still plays its walk, and the rats' scene from the cellar's mark.
        const runtime = new StoryRuntime(await library.open(gameId, ME))

        runtime.start(0)
        runtime.next()
        runtime.next()
        expect(runtime.snapshot.step.type).toBe('walk')
    })

    it('adds what an older whole game carries to a newer prologue installed first', async () => {
        const game = buildGame()
        const library = new GameLibrary(memoryLibraryStorage().storage)

        await library.install(await game.prologue('2026-12-23'), ME)
        const outcome = await library.install(await game.full('2026-12-22'), ME)

        expect(outcome).toMatchObject({ addedChapters: ['Act'], wasOlder: true, release: '2026-12-23' })
        expect(contentOf(await library.open(outcome.gameId, ME))).toEqual(WHOLE)
    })

    it('keeps the scenes and dungeons of a whole game a newer prologue leaves out', async () => {
        const game = buildGame()
        const library = new GameLibrary(memoryLibraryStorage().storage)

        await library.install(await game.full('2026-12-22'), ME)
        const outcome = await library.install(await game.prologue('2026-12-23'), ME)

        expect(outcome).toMatchObject({ updatedChapters: ['Prologue'], wasOlder: false })
        expect(contentOf(await library.open(outcome.gameId, ME))).toEqual(WHOLE)
        // Carried elsewhere, the profile's copy reads back whole.
        const carried = new GameLibrary(memoryLibraryStorage().storage)

        await carried.install(await library.archive(outcome.gameId, ME), ME)
        expect(contentOf(await carried.open(outcome.gameId, ME))).toEqual(WHOLE)
    })
})
