import {
    applyImport,
    chapterIn,
    countingEnvironment,
    createProject,
    flattenStoredNodes,
    previewImport,
    readGameArchive,
    readProjectBackup,
    type ChapterDocument,
    type ProjectDocument,
} from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { ProjectAssets } from '../../../src/projects/session/projectAssets'
import { ProjectExport } from '../../../src/projects/session/projectExport'
import { memoryProjectStore } from '../../../src/platform/memoryProjectStore'

const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

/** What a project imported from this text gives out, with a picture of the street, over a store in memory. */
async function exportOf(text: string) {
    const memory = memoryProjectStore()
    const environment = countingEnvironment({ date: '2026-12-11T10:00:00.000Z' })
    const created = createProject({ name: 'The Letter', locale: 'en' }, environment)
    const applied = applyImport(previewImport(text, created, layout), created, [], { type: 'newChapters' }, { fileName: null }, environment)
    let project: ProjectDocument = applied.project
    const chapters: ChapterDocument[] = applied.chapters
    const assets = new ProjectAssets({
        store: memory.store,
        environment,
        project: () => project,
        saveProject: saved => {
            project = saved
            return Promise.resolve()
        },
    })

    await assets.addFiles([{ name: 'street.png', mediaType: 'image/png', bytes: new Uint8Array([1]) }], () => Promise.resolve(1))
    const inOrder = (ids: readonly string[]) => ids.flatMap(id => chapters.find(chapter => chapter.id === id) ?? [])
    const exports = new ProjectExport({
        store: memory.store,
        project: () => project,
        storedDocuments: () => inOrder([...project.chapterOrder, ...project.sceneOrder]),
        language: () => 'en',
        chapters: () => inOrder(project.chapterOrder).map(chapter => chapterIn(chapter, 'en', project)),
        scenes: () => inOrder(project.sceneOrder).map(scene => chapterIn(scene, 'en', project)),
        assetUrl: assetId => assets.assetUrl(assetId),
    })

    return { exports, project: () => project, chapters }
}

const STORY = '# One\n[bg: street]\nHello.\n# Two\nGoodbye.'

describe('what a project gives out', () => {
    it('is the whole story as text, or the chapters chosen', async () => {
        const { exports, chapters } = await exportOf(STORY)

        expect(exports.exportText(null)).toContain('# Two')
        const chosen = exports.exportText([String(chapters[1]?.id)])

        expect([chosen.includes('# One'), chosen.includes('Goodbye.')]).toEqual([false, true])
    })

    it('is the game and a backup, with the project’s files read from the store', async () => {
        const { exports, project } = await exportOf(STORY)
        const exportedAt = new Date('2026-12-11T10:00:00.000Z')

        const game = await readGameArchive(await exports.exportGame('1.0', project().chapterOrder, exportedAt))

        expect([game.chapters.length, game.manifest.release]).toEqual([2, '1.0'])
        const backup = await readProjectBackup(await exports.backup(exportedAt))

        expect([backup.chapters.length, [...backup.assetFiles.values()]]).toEqual([2, [new Uint8Array([1])]])
    })

    it('is the story to play from a chapter, its files at their addresses', async () => {
        const { exports, project, chapters } = await exportOf(STORY)
        const playable = await exports.playable(String(chapters[1]?.id))

        expect(playable.project.chapterOrder).toEqual([chapters[1]?.id])
        expect(playable.chapters.map(chapter => chapter.title)).toEqual(['One', 'Two'])
        const assetId = String(project().assets[0]?.id)

        expect([...playable.assetUrls]).toEqual([[assetId, `memory:${project().id}/${assetId}`]])
    })

    it('is the story to preview from a page reached, or from its chapter’s start when none is', async () => {
        const { exports, chapters } = await exportOf(STORY)
        const chapterId = String(chapters[1]?.id)
        const pageId = String(flattenStoredNodes(chapters[1]?.nodes ?? []).find(node => node.type === 'page')?.id)
        const now = new Date('2026-12-11T10:00:00.000Z')

        const reached = await exports.previewFrom(chapterId, pageId, now)

        expect([reached.note, reached.resumeFrom === null, reached.story.project.chapterOrder]).toEqual([null, false, [chapterId]])
        const unreached = await exports.previewFrom(chapterId, 'nowhere', now)

        expect([unreached.note, unreached.resumeFrom]).toEqual(['unreached', null])
    })
})
