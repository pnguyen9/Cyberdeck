import { describe, expect, it } from 'vitest'
import {
    ArchiveError,
    assignAsset,
    countingEnvironment,
    createGameArchive,
    createProject,
    dungeonsOf,
    importText,
    MANIFEST_PATH,
    matchAssetFile,
    projectFromGame,
    readGameArchive,
    readZip,
    storeImport,
    uncountedEndingIds,
    writeZip,
    type ChapterDocument,
    type ProjectDocument,
} from '../../src/index'
import { required } from '../../src/shared/required'
import { monospaceLayout } from '../monospaceLayout'

/**
 * Three chapters: the first shows a street and plays nothing; the second walks the cellar, whose view and rats'
 * scene have pictures of their own; the third plays the finale, which leads to an ending of its own.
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
    '[view: Cellar 2,2 facing east = cellar-wall]',
    '# One',
    '[bg: street]',
    'Morning.',
    '# Two',
    '[walk: Cellar from S facing east]',
    'Out.',
    '# Three',
    '[play: Finale]',
    'Evening.',
    '# Scene: Rats',
    '[bg: nest]',
    'Rats!',
    '# Scene: Finale',
    '[ending: Dawn]',
]
const FILES = ['street.png', 'cellar-wall.png', 'nest.png']
const EXPORTED_AT = new Date('2026-12-21T10:00:00Z')

function buildGame() {
    const environment = countingEnvironment()
    const stored = storeImport(
        importText(STORY.join('\n'), { layout: monospaceLayout, locale: 'en' }),
        createProject({ name: 'Cellar', locale: 'en' }, environment),
        { fileName: null },
        environment,
    )
    let project: ProjectDocument = stored.project

    for (const fileName of FILES) {
        project = assignAsset(project, required(matchAssetFile(fileName, 'image/png', project)), {
            id: `asset-${fileName}`,
            fileName,
            mediaType: 'image/png',
            byteSize: 1,
        })
    }
    const documents: ChapterDocument[] = [...stored.chapters, ...stored.scenes]
    const idOf = (title: string) => required(documents.find(document => document.title === title)).id
    const archive = (titles: readonly string[]) => createGameArchive({
        project,
        chapters: documents,
        includedChapterIds: titles.map(idOf),
        leftOutChapters: 'hidden',
        // Each file a content of its own, so that none is stored under another's name.
        readAsset: asset => Promise.resolve(new Uint8Array([FILES.indexOf(asset.fileName)])),
        release: '1.0',
        exportedAt: EXPORTED_AT,
    })

    return { project, idOf, cellarId: required(dungeonsOf(project)[0]).id, archive }
}

describe('a game archive of some chapters', () => {
    it('leaves out the scenes and dungeons they do not reach, and their pictures, naming what it leaves out', async () => {
        const game = buildGame()
        const bytes = await game.archive(['One'])
        const archive = await readGameArchive(bytes)

        expect(archive.scenes).toEqual([])
        expect(readZip(bytes).map(entry => entry.path).filter(path => path.startsWith('scenes/'))).toEqual([])
        expect(archive.manifest.leftOut).toEqual({ sceneIds: [game.idOf('Rats'), game.idOf('Finale')], dungeonIds: [game.cellarId] })
        expect(archive.manifest.archiveFormat).toBe(2)
        expect(archive.manifest.project.dungeons).toEqual([])
        expect(archive.manifest.project.sceneOrder).toEqual(game.project.sceneOrder)
        expect(Object.keys(archive.manifest.assetFiles)).toEqual(['asset-street.png'])
        // Made a project again, it lists only the scenes it carries.
        expect(projectFromGame(archive).backup.project.sceneOrder).toEqual([])
    })

    it("carries a dungeon a chapter walks, its view's picture, and the scenes its marks play with their pictures", async () => {
        const game = buildGame()
        const archive = await readGameArchive(await game.archive(['Two']))

        expect(archive.scenes.map(scene => scene.title)).toEqual(['Rats'])
        expect(dungeonsOf(archive.manifest.project).map(dungeon => dungeon.id)).toEqual([game.cellarId])
        expect(archive.manifest.leftOut).toEqual({ sceneIds: [game.idOf('Finale')], dungeonIds: [] })
        expect(Object.keys(archive.manifest.assetFiles).sort()).toEqual(['asset-cellar-wall.png', 'asset-nest.png'])
    })

    it('is of the format every Datajack reads when it leaves nothing out, as the whole game is', async () => {
        const game = buildGame()
        const whole = await readGameArchive(await game.archive(['One', 'Two', 'Three']))
        const twoAndThree = await readGameArchive(await game.archive(['Two', 'Three']))

        for (const archive of [whole, twoAndThree]) {
            expect(archive.manifest.archiveFormat).toBe(1)
            expect(archive.manifest).not.toHaveProperty('leftOut')
            expect(archive.scenes.map(scene => scene.title)).toEqual(['Rats', 'Finale'])
        }
    })

    it('keeps quiet about the endings of the scenes only a chapter it keeps quiet about plays', async () => {
        const game = buildGame()
        const archive = await readGameArchive(await game.archive(['One']))
        const dawn = required(game.project.endings.find(ending => ending.name === 'Dawn'))

        expect([...uncountedEndingIds(archive.manifest.chapters)]).toEqual([dawn.id])
    })
})

describe('a game archive leaving content out refuses', () => {
    async function problemOf(change: (manifest: Record<string, unknown>) => void): Promise<unknown> {
        const bytes = await buildGame().archive(['One'])
        const files = new Map(await Promise.all(readZip(bytes).map(async entry => [entry.path, await entry.read()] as const)))
        const manifest = JSON.parse(new TextDecoder().decode(files.get(MANIFEST_PATH))) as Record<string, unknown>

        change(manifest)
        files.set(MANIFEST_PATH, new TextEncoder().encode(JSON.stringify(manifest)))
        const altered = await writeZip([...files].map(([path, content]) => ({ path, bytes: content, compress: false })), EXPORTED_AT)

        return readGameArchive(altered).then(() => 'accepted', (error: unknown) => error instanceof ArchiveError ? error.problem : error)
    }

    it('a scene left out that the project does not list, or a dungeon left out that it holds', async () => {
        expect(await problemOf(manifest => { manifest.leftOut = { sceneIds: ['elsewhere'], dungeonIds: [] } })).toMatchObject({
            code: 'invalidDocument',
            detail: 'game.leftOut.sceneIds: expected scenes of game.project.sceneOrder',
        })
        expect(await problemOf(manifest => {
            const project = manifest.project as ProjectDocument

            manifest.project = { ...project, dungeons: [{ ...required(buildGame().project.dungeons?.[0]) }] }
        })).toMatchObject({ code: 'invalidDocument', detail: 'game.leftOut.dungeonIds: expected dungeons game.project does not hold' })
    })

    it('a scene it says it carries but lacks, as a game made with an older Cyberdeck would', async () => {
        expect(await problemOf(manifest => { manifest.leftOut = { sceneIds: [], dungeonIds: [] } })).toMatchObject({ code: 'notAGame' })
    })
})
