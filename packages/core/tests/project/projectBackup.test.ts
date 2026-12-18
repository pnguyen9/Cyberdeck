import { describe, expect, it } from 'vitest'
import {
    applyImport,
    BackupError,
    assignAsset,
    createProject,
    createProjectBackup,
    matchAssetFile,
    previewImport,
    readProjectBackup,
    readZip,
    writeZip,
} from '../../src/index'
import { monospaceLayout } from '../monospaceLayout'
import { required } from '../../src/shared/required'

const NOW = new Date('2026-10-26T12:00:00Z')

function buildProject() {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW.toISOString() }
    const empty = createProject({ name: 'The Letter', locale: 'en' }, environment)
    const preview = previewImport('# One\n[bg: street]\nHello.\n# Two\nGoodbye.', empty, monospaceLayout)
    const applied = applyImport(preview, empty, [], { type: 'newChapters' }, { fileName: 'letter.docx' }, environment)
    const project = assignAsset(applied.project, required(matchAssetFile('street.png', 'image/png', applied.project)), {
        id: 'asset-street',
        fileName: 'street.png',
        mediaType: 'image/png',
        byteSize: 3,
    })

    return { project, chapters: applied.chapters }
}

const readAsset = () => Promise.resolve(new Uint8Array([1, 2, 3]))

describe('project backups', () => {
    it('hold the project folder: project, chapters with their import history, and files under their identifier', async () => {
        const { project, chapters } = buildProject()
        const bytes = await createProjectBackup(project, chapters, readAsset, NOW)

        expect(readZip(bytes).map(entry => entry.path)).toEqual([
            `${project.id}/project.json`,
            `${project.id}/chapters/${required(chapters[0]).id}.json`,
            `${project.id}/chapters/${required(chapters[1]).id}.json`,
            `${project.id}/assets/asset-street`,
        ])
        const backup = await readProjectBackup(bytes)

        expect(backup.project).toEqual(project)
        expect(backup.chapters).toEqual(chapters)
        expect(backup.chapters[0]?.importedFrom?.fileName).toBe('letter.docx')
        expect(backup.assetFiles.get('asset-street')).toEqual(new Uint8Array([1, 2, 3]))
    })

    it('refuse what is not a backup, and damaged files, with the problem for the author', async () => {
        const { project, chapters } = buildProject()

        await expect(readProjectBackup(await writeZip([{ path: 'game.json', bytes: new Uint8Array(), compress: false }], NOW)))
            .rejects.toEqual(new BackupError({ code: 'notBackup' }))

        const backup = await createProjectBackup(project, chapters, readAsset, NOW)
        const files = new Map(await Promise.all(readZip(backup).map(async entry => [entry.path, await entry.read()] as const)))
        const chapterPath = `${project.id}/chapters/${required(chapters[0]).id}.json`
        /** The backup with `changed` files replaced, and those named in `removed` taken out. */
        const altered = (changed: ReadonlyMap<string, Uint8Array<ArrayBuffer>>, removed: readonly string[] = []) => writeZip(
            [...new Map([...files, ...changed])].filter(([path]) => !removed.includes(path))
                .map(([path, content]) => ({ path, bytes: content, compress: false })),
            NOW,
        )
        const problemOf = async (bytes: Promise<Uint8Array<ArrayBuffer>>) => {
            const error: unknown = await readProjectBackup(await bytes).catch((refused: unknown) => refused)

            return error instanceof BackupError ? error.problem : error
        }
        const text = (content: string) => new TextEncoder().encode(content)

        expect(await problemOf(altered(new Map([[`${project.id}/assets/asset-street`, new Uint8Array([1])]]))))
            .toEqual({ code: 'damagedFile', fileName: 'street.png' })
        expect(await problemOf(altered(new Map(), [`${project.id}/assets/asset-street`]))).toEqual({ code: 'missingFile', fileName: 'street.png' })
        expect(await problemOf(altered(new Map(), [chapterPath]))).toEqual({ code: 'missingChapter', path: chapterPath })
        expect(await problemOf(altered(new Map([[chapterPath, text('{')]])))).toEqual({ code: 'invalidJson', path: chapterPath })
        expect(await problemOf(altered(new Map([[chapterPath, text('[]')]]))))
            .toEqual({ code: 'invalidDocument', path: chapterPath, detail: 'chapter: expected an object' })
        expect(await problemOf(altered(new Map([[chapterPath, required(files.get(`${project.id}/chapters/${required(chapters[1]).id}.json`))]]))))
            .toEqual({ code: 'otherChapter', path: chapterPath })
    })
})
