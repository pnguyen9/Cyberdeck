import { createInvoke, parseDocument } from '@cyberdeck/desktop/invoke'
import { PROJECT_ASSETS_PATH, type DesktopBridge } from '../../shared/bridge'
import type { ProjectStore } from '../projects/projectStore'

/**
 * Projects as folders on the disk, reached through the preload bridge. Their assets are served
 * under `origin`, the page's own.
 */
export function createDesktopProjectStore(bridge: DesktopBridge, origin: string): ProjectStore {
    const invoke = createInvoke(bridge)

    return {
        listProjects: async () => (await invoke('projects:list')).map(parseDocument),
        readProject: async projectId => parseDocument(await invoke('projects:readProject', projectId)),
        readChapters: async projectId => (await invoke('projects:readChapters', projectId)).map(parseDocument),
        writeProject: project => invoke('projects:writeProject', project.id, JSON.stringify(project, null, 2)),
        writeChapter: (projectId, chapter) => invoke('projects:writeChapter', projectId, chapter.id, JSON.stringify(chapter, null, 2)),
        deleteChapter: (projectId, chapterId) => invoke('projects:deleteChapter', projectId, chapterId),
        writeAsset: (projectId, assetId, bytes) => invoke('projects:writeAsset', projectId, assetId, bytes),
        readAsset: async (projectId, assetId) => new Uint8Array(await invoke('projects:readAsset', projectId, assetId)),
        assetUrl: (projectId, assetId) => Promise.resolve(`${origin}${PROJECT_ASSETS_PATH}${projectId}/${assetId}`),
        deleteAsset: (projectId, assetId) => invoke('projects:deleteAsset', projectId, assetId),
        deleteProject: projectId => invoke('projects:deleteProject', projectId),
        folder: {
            current: () => invoke('projects:folder'),
            choose: locale => invoke('projects:chooseFolder', locale),
        },
    }
}
