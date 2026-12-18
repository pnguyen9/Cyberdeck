import { createObjectUrlCache, databaseOpener, keysStartingWith, transactionRunner } from '@cyberdeck/stage'
import { AuthorError } from '../projects/session/authorError'
import type { ProjectStore } from '../projects/session/projectStore'

const DATABASE_NAME = 'cyberdeck-projects'
const DATABASE_VERSION = 1
const PROJECTS = 'projects'
/** Keyed `<project>/<chapter>` and `<project>/<asset>`, so that a project's entries form one key range. */
const CHAPTERS = 'chapters'
const ASSETS = 'assets'

/**
 * Projects in the browser's IndexedDB. The browser is asked to keep them even when space runs short.
 * Backups remain the author's safety.
 */
export function createIndexedDbProjectStore(): ProjectStore {
    /* eslint-disable-next-line @typescript-eslint/no-unnecessary-condition --
       navigator.storage is missing outside secure contexts, and persist in some browsers */
    void navigator.storage?.persist?.().catch(() => false)
    const refused = () => new AuthorError(text => text.storageRefused)
    const open = databaseOpener(
        indexedDB,
        { name: DATABASE_NAME, version: DATABASE_VERSION, stores: [PROJECTS, CHAPTERS, ASSETS] },
        { refused, blocked: refused },
    )
    const run = transactionRunner(open, () => new AuthorError(text => text.saveFailed))
    const read = transactionRunner(open, () => new AuthorError(text => text.readFailed))
    const rangeOf = (projectId: string) => keysStartingWith(`${projectId}/`)
    const urls = createObjectUrlCache()
    const readBlob = async (projectId: string, assetId: string): Promise<Blob> => {
        const blob: unknown = await read([ASSETS], 'readonly', transaction => transaction.objectStore(ASSETS).get(`${projectId}/${assetId}`))

        if (!(blob instanceof Blob)) {
            throw new AuthorError(text => text.fileMissing({ assetId }))
        }
        return blob
    }

    return {
        listProjects: async () => await read([PROJECTS], 'readonly', transaction => transaction.objectStore(PROJECTS).getAll()) ?? [],
        readProject: async projectId =>
            await read([PROJECTS], 'readonly', transaction => transaction.objectStore(PROJECTS).get(projectId)) ?? null,
        readChapters: async projectId =>
            await read([CHAPTERS], 'readonly', transaction => transaction.objectStore(CHAPTERS).getAll(rangeOf(projectId))) ?? [],
        writeProject: async project => {
            await run([PROJECTS], 'readwrite', transaction => transaction.objectStore(PROJECTS).put(project, project.id))
        },
        writeChapter: async (projectId, chapter) => {
            await run([CHAPTERS], 'readwrite', transaction => transaction.objectStore(CHAPTERS).put(chapter, `${projectId}/${chapter.id}`))
        },
        deleteChapter: async (projectId, chapterId) => {
            await run([CHAPTERS], 'readwrite', transaction => transaction.objectStore(CHAPTERS).delete(`${projectId}/${chapterId}`))
        },
        writeAsset: async (projectId, assetId, bytes, mediaType) => {
            urls.forget(`${projectId}/${assetId}`)
            await run([ASSETS], 'readwrite', transaction =>
                transaction.objectStore(ASSETS).put(new Blob([bytes], { type: mediaType }), `${projectId}/${assetId}`))
        },
        readAsset: async (projectId, assetId) => new Uint8Array(await (await readBlob(projectId, assetId)).arrayBuffer()),
        assetUrl: async (projectId, assetId) => urls.urlOf(`${projectId}/${assetId}`, () => readBlob(projectId, assetId)),
        deleteAsset: async (projectId, assetId) => {
            urls.forget(`${projectId}/${assetId}`)
            await run([ASSETS], 'readwrite', transaction => transaction.objectStore(ASSETS).delete(`${projectId}/${assetId}`))
        },
        deleteProject: async projectId => {
            urls.forgetStartingWith(`${projectId}/`)
            await run([PROJECTS, CHAPTERS, ASSETS], 'readwrite', transaction => {
                transaction.objectStore(PROJECTS).delete(projectId)
                transaction.objectStore(CHAPTERS).delete(rangeOf(projectId))
                transaction.objectStore(ASSETS).delete(rangeOf(projectId))
            })
        },
    }
}
