import { createGameArchive, createProject, type ChapterDocument, type IdChanges, type StoredNode } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { GameLibrary } from '../../src/model/gameLibrary'
import { installedIdChanges } from '../../src/model/installedIdChanges'
import { memoryLibraryStorage } from '../library/memoryLibraryStorage'

const page = (id: string): StoredNode => ({ type: 'page', id, kind: 'narration', speakerId: null, text: id, commandsBefore: [], inlineCommands: [] })

/** The chapter in English, and in French under the ids given: its own, or the English ones. */
const chapter = (frenchIds: readonly string[]): ChapterDocument => ({
    formatVersion: '3.13',
    id: 'one',
    title: 'One',
    nodes: [page('en-1'), page('en-2')],
    translations: { fr: { title: 'Un', nodes: frenchIds.map(page) } },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
})

const BEFORE = chapter(['fr-1', 'fr-2', 'fr-3'])
const SHARED = chapter(['en-1', 'en-2', 'fr-3'])

describe('the identifiers a newer export of a game changes', () => {
    it('are those of the installed translations, to the first language\'s, where the newer export shares them', () => {
        expect([...installedIdChanges([BEFORE], [SHARED])]).toEqual([['fr-1', 'en-1'], ['fr-2', 'en-2']])
    })

    it('are none for a chapter the newer export does not bring, or one it still names as it was', () => {
        expect(installedIdChanges([BEFORE], []).size).toBe(0)
        expect(installedIdChanges([BEFORE], [BEFORE]).size).toBe(0)
    })

    it('are told for the profile\'s progress and saves when the newer export is installed, and only then', async () => {
        let nextId = 1
        const environment = { createId: () => `id-${String(nextId++)}`, now: () => '2026-10-26T09:00:00.000Z' }
        const project = { ...createProject({ name: 'Letter', locale: 'en' }, environment), languages: ['en', 'fr'], chapterOrder: ['one'] }
        const exported = (document: ChapterDocument, exportedAt: string) => createGameArchive({
            project,
            chapters: [document],
            includedChapterIds: ['one'],
            readAsset: () => Promise.resolve(new Uint8Array()),
            release: '1.0',
            exportedAt: new Date(exportedAt),
        })
        const told: [string, string, IdChanges][] = []
        const library = new GameLibrary(memoryLibraryStorage().storage, {
            idsChanged: (profileId, gameId, changes) => Promise.resolve(void told.push([profileId, gameId, changes])),
        })

        await library.install(await exported(BEFORE, '2026-10-01'), 'sam')
        await library.install(await exported(SHARED, '2026-09-01'), 'sam')
        expect(told).toEqual([])
        await library.install(await exported(SHARED, '2026-11-01'), 'sam')
        expect(told).toEqual([['sam', project.id, new Map([['fr-1', 'en-1'], ['fr-2', 'en-2']])]])
    })
})
