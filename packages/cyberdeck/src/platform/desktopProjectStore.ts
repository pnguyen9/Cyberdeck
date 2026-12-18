import { createInvoke, parseDocument } from '@cyberdeck/desktop/invoke'
import { PROJECT_ASSETS_PATH, type DesktopBridge } from '../../shared/bridge'
import { AuthorError } from '../projects/session/authorError'
import type { ProjectStore } from '../projects/session/projectStore'

/**
 * Projects as folders on the disk, reached through the preload bridge. Their assets are served
 * under `origin`, the page's own. A write or deletion the main process fails, or an asset it cannot
 * read, is an `AuthorError`, as in the browser.
 */
export function createDesktopProjectStore(bridge: DesktopBridge, origin: string): ProjectStore {
    const invoke = createInvoke(bridge)
    const save = createInvoke(bridge, () => new AuthorError(text => text.saveFailed))

    return {
        listProjects: async () => (await invoke('projects:list')).map(parseDocument),
        readProject: async projectId => parseDocument(await invoke('projects:readProject', projectId)),
        readChapters: async projectId => (await invoke('projects:readChapters', projectId)).map(parseDocument),
        writeProject: project => save('projects:writeProject', project.id, JSON.stringify(project, null, 2)),
        writeChapter: (projectId, chapter) => save('projects:writeChapter', projectId, chapter.id, JSON.stringify(chapter, null, 2)),
        deleteChapter: (projectId, chapterId) => save('projects:deleteChapter', projectId, chapterId),
        writeAsset: (projectId, assetId, bytes) => save('projects:writeAsset', projectId, assetId, bytes),
        readAsset: async (projectId, assetId) => {
            const read = createInvoke(bridge, () => new AuthorError(text => text.fileMissing(assetId)))

            return new Uint8Array(await read('projects:readAsset', projectId, assetId))
        },
        assetUrl: (projectId, assetId) => Promise.resolve(`${origin}${PROJECT_ASSETS_PATH}${projectId}/${assetId}`),
        deleteAsset: (projectId, assetId) => save('projects:deleteAsset', projectId, assetId),
        deleteProject: projectId => save('projects:deleteProject', projectId),
        folder: {
            current: () => invoke('projects:folder'),
            choose: locale => invoke('projects:chooseFolder', locale),
        },
    }
}
