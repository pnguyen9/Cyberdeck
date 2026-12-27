import { applyImport, countingEnvironment, createProject, previewImport, type ProjectDocument } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { ProjectAssets } from '../../../src/projects/session/projectAssets'
import { memoryProjectStore } from '../../../src/platform/memoryProjectStore'

const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }
const file = (name: string, mediaType: string, byte: number) => ({ name, mediaType, bytes: new Uint8Array([byte]) })

/** The files of a project imported from this text, over a store in memory, with what happens recorded in order. */
function assetsOf(text: string) {
    const memory = memoryProjectStore()
    const environment = countingEnvironment({ date: '2026-12-11T10:00:00.000Z' })
    const created = createProject({ name: 'The Letter', locale: 'en' }, environment)
    const preview = previewImport(text, created, layout)
    let project: ProjectDocument = applyImport(preview, created, [], { type: 'newChapters' }, { fileName: null }, environment).project
    const events: string[] = []
    const store = {
        ...memory.store,
        writeAsset: (projectId: string, assetId: string, bytes: Uint8Array<ArrayBuffer>, mediaType: string) => {
            events.push(`write ${assetId}`)
            return memory.store.writeAsset(projectId, assetId, bytes, mediaType)
        },
        deleteAsset: (projectId: string, assetId: string) => {
            events.push(`delete ${assetId}`)
            return memory.store.deleteAsset(projectId, assetId)
        },
    }
    const assets = new ProjectAssets({
        store,
        environment,
        project: () => project,
        saveProject: saved => {
            events.push(`save ${saved.assets.map(asset => asset.id).join(' ')}`)
            project = saved
            return Promise.resolve()
        },
    })

    return { assets, events, files: memory.assets, project: () => project }
}

describe('a project’s files', () => {
    it('are written before the project lists them, and deleted once it stops listing them', async () => {
        const { assets, events, files, project } = assetsOf('[bg: street]\nHello.')

        await assets.addFiles([file('street.png', 'image/png', 1)], () => Promise.resolve(1))
        const [first] = project().assets

        await assets.addFiles([file('street.webp', 'image/webp', 2)], () => Promise.resolve(1))
        const [second] = project().assets

        expect(events).toEqual([
            `write ${String(first?.id)}`,
            `save ${String(first?.id)}`,
            `write ${String(second?.id)}`,
            `save ${String(second?.id)}`,
            `delete ${String(first?.id)}`,
        ])
        expect([...files.keys()]).toEqual([`${project().id}/${String(second?.id)}`])
    })

    it('tell the size of a heavy picture an entry shows, not of an SVG, an unused or an unreadable one', async () => {
        const { assets, files } = assetsOf('[bg: street]\n[bg: alley]\n[bg: roof]\n[bg: field]\nHello.')
        const sizes = [null, { width: 6000, height: 4000 }, { width: 1920, height: 1080 }]
        const given = [
            file('street.png', '', 1),
            file('alley.png', '', 2),
            file('roof.svg', '', 1),
            file('field.png', '', 0),
            file('nowhere.png', '', 1),
        ]
        const matches = await assets.addFiles(given, () => Promise.resolve(1), bytes => Promise.resolve(sizes[bytes[0] ?? 0] ?? null))

        expect(matches.map(match => [match.fileName, match.target !== null && match.heavySize])).toEqual([
            ['street.png', { width: 6000, height: 4000 }],
            ['alley.png', undefined],
            ['roof.svg', undefined],
            ['field.png', undefined],
            ['nowhere.png', false],
        ])
        expect([...files.values()]).toHaveLength(4)
    })

    it('make a picture named cover the cover of a game that has none, and only then', async () => {
        const { assets, project } = assetsOf('Hello.')
        const covers = [file('Cover.png', 'image/png', 1), file('cover.webp', 'image/webp', 2)]
        const matches = await assets.addFiles(covers, () => Promise.resolve(1))

        expect(matches).toEqual([
            { fileName: 'Cover.png', target: { type: 'cover' } },
            { fileName: 'cover.webp', target: null, unused: 'noEntry' },
        ])
        expect(project().assets.map(asset => asset.fileName)).toEqual(['Cover.png'])
        expect(project().details.coverAssetId).toBe(project().assets[0]?.id)
    })

    it('make a font of a font file measured, and leave out one that cannot be', async () => {
        const { assets, files, project } = assetsOf('Hello.')
        const matches = await assets.addFiles([file('Title.ttf', '', 1), file('Broken.ttf', '', 2)], bytes =>
            bytes[0] === 1 ? Promise.resolve(1.2) : Promise.reject(new Error('unreadable')))

        expect(matches).toEqual([
            { fileName: 'Title.ttf', target: { type: 'font', fontId: project().fonts[0]?.id } },
            { fileName: 'Broken.ttf', target: null, unused: 'unknownKind' },
        ])
        expect(files.size).toBe(1)
    })

    it('take a picture as the cover, refuse another kind of file, and delete the cover’s file once removed', async () => {
        const { assets, files, project } = assetsOf('Hello.')

        await assets.setCover(file('front.png', 'image/png', 1))
        const coverId = project().details.coverAssetId

        expect(await assets.assetUrl(String(coverId))).toBe(`memory:${project().id}/${String(coverId)}`)
        await expect(assets.setCover(file('front.mp3', 'audio/mpeg', 2))).rejects.toThrow('a cover must be')

        await assets.setCover(null)
        expect([project().details.coverAssetId, project().assets, files.size]).toEqual([null, [], 0])
    })
})
