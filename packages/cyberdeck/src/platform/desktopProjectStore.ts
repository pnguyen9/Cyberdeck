import { createInvoke, parseDocument } from '@cyberdeck/desktop/invoke'
import { PROJECT_ASSETS_PATH, type DesktopBridge } from '../../shared/bridge'
import { AuthorError } from '../projects/session/authorError'
import type { ProjectStore } from '../projects/session/projectStore'

/**
 * Projects as folders on the disk, reached through the preload bridge. Their assets are served
 * under `origin`, the page's own. A call the main process fails is an `AuthorError`, as in the
 * browser: a read, a write or deletion, an asset it cannot read, or a change of the projects folder.
 */
export function createDesktopProjectStore(bridge: DesktopBridge, origin: string): ProjectStore {
    const read = createInvoke(bridge, () => new AuthorError(text => text.readFailed))
    const save = createInvoke(bridge, () => new AuthorError(text => text.saveFailed))
    const changeFolder = createInvoke(bridge, () => new AuthorError(text => text.folderNotChanged))

    return {
        listProjects: async () => (await read('projects:list')).map(parseDocument),
        readProject: async projectId => parseDocument(await read('projects:readProject', projectId)),
        readChapters: async projectId => (await read('projects:readChapters', projectId)).map(parseDocument),
        writeProject: project => save('projects:writeProject', project.id, JSON.stringify(project, null, 2)),
        writeChapter: (projectId, chapter) => save('projects:writeChapter', projectId, chapter.id, JSON.stringify(chapter, null, 2)),
        deleteChapter: (projectId, chapterId) => save('projects:deleteChapter', projectId, chapterId),
        writeAsset: (projectId, assetId, bytes) => save('projects:writeAsset', projectId, assetId, bytes),
        readAsset: async (projectId, assetId) => {
            const readFile = createInvoke(bridge, () => new AuthorError(text => text.fileMissing({ assetId })))

            return new Uint8Array(await readFile('projects:readAsset', projectId, assetId))
        },
        assetUrl: (projectId, assetId) => Promise.resolve(`${origin}${PROJECT_ASSETS_PATH}${projectId}/${assetId}`),
        deleteAsset: (projectId, assetId) => save('projects:deleteAsset', projectId, assetId),
        deleteProject: projectId => save('projects:deleteProject', projectId),
        folder: {
            current: () => read('projects:folder'),
            choose: locale => changeFolder('projects:chooseFolder', locale),
        },
    }
}
