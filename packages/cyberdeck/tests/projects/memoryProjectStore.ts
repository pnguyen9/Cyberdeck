import type { ProjectStore } from '../../src/projects/session/projectStore'

/** Projects in memory; documents go through JSON as they would to a disk. */
export function memoryProjectStore() {
    const projects = new Map<string, string>()
    const chapters = new Map<string, string>()
    const assets = new Map<string, Uint8Array<ArrayBuffer>>()
    const store: ProjectStore = {
        listProjects: () => Promise.resolve([...projects.values()].map(text => JSON.parse(text) as unknown)),
        readProject: projectId => {
            const text = projects.get(projectId)

            return Promise.resolve(text === undefined ? null : JSON.parse(text) as unknown)
        },
        readChapters: projectId =>
            Promise.resolve([...chapters].filter(([key]) => key.startsWith(`${projectId}/`)).map(([, text]) => JSON.parse(text) as unknown)),
        writeProject: project => {
            projects.set(project.id, JSON.stringify(project))
            return Promise.resolve()
        },
        writeChapter: (projectId, chapter) => {
            chapters.set(`${projectId}/${chapter.id}`, JSON.stringify(chapter))
            return Promise.resolve()
        },
        deleteChapter: (projectId, chapterId) => {
            chapters.delete(`${projectId}/${chapterId}`)
            return Promise.resolve()
        },
        writeAsset: (projectId, assetId, bytes) => {
            assets.set(`${projectId}/${assetId}`, bytes)
            return Promise.resolve()
        },
        readAsset: (projectId, assetId) => {
            const bytes = assets.get(`${projectId}/${assetId}`)

            return bytes === undefined ? Promise.reject(new Error(`The file ${assetId} is missing`)) : Promise.resolve(bytes)
        },
        assetUrl: (projectId, assetId) => Promise.resolve(`memory:${projectId}/${assetId}`),
        deleteAsset: (projectId, assetId) => {
            assets.delete(`${projectId}/${assetId}`)
            return Promise.resolve()
        },
        deleteProject: projectId => {
            projects.delete(projectId)

            for (const map of [chapters, assets]) {
                for (const key of [...map.keys()].filter(key => key.startsWith(`${projectId}/`))) {
                    map.delete(key)
                }
            }
            return Promise.resolve()
        },
    }

    return { store, chapters, assets }
}
