import { createInvoke, parseDocument } from '@cyberdeck/desktop/invoke'
import { INSTALLED_ASSETS_PATH, type DesktopBridge } from '../../shared/bridge'
import { LibraryNotStoredError, type LibraryStorage } from '../model/gameLibrary'

/**
 * Installed games as files in the desktop player's data folder, reached through the preload bridge.
 * Their assets are served under `origin`, the page's own. A call the main process fails is a
 * `LibraryNotStoredError`, as in the browser.
 */
export function createDesktopLibraryStorage(bridge: DesktopBridge, origin: string): LibraryStorage {
    const invoke = createInvoke(bridge, () => new LibraryNotStoredError('notStored'))

    return {
        listManifests: async profileId => (await invoke('library:listManifests', profileId)).map(parseDocument),
        readManifest: async (profileId, gameId) => parseDocument(await invoke('library:readManifest', profileId, gameId)),
        writeManifest: (profileId, gameId, manifest) => invoke('library:writeManifest', profileId, gameId, JSON.stringify(manifest, null, 2)),
        readChapter: async (profileId, gameId, chapterId) => parseDocument(await invoke('library:readChapter', profileId, gameId, chapterId)),
        writeChapter: (profileId, gameId, chapter) =>
            invoke('library:writeChapter', profileId, gameId, chapter.id, JSON.stringify(chapter, null, 2)),
        hasAsset: fileName => invoke('library:hasAsset', fileName),
        writeAsset: (fileName, bytes) => invoke('library:writeAsset', fileName, bytes),
        readAsset: async fileName => {
            const bytes = await invoke('library:readAsset', fileName)

            // Crossing processes, the bytes may arrive in a view of a larger buffer: copied into their own.
            return bytes === null ? null : new Uint8Array(bytes)
        },
        assetUrl: fileName => Promise.resolve(`${origin}${INSTALLED_ASSETS_PATH}${fileName}`),
        removeGame: (profileId, gameId) => invoke('library:removeGame', profileId, gameId),
        removeLibrary: profileId => invoke('library:removeLibrary', profileId),
        listAllManifests: async () => (await invoke('library:listAllManifests')).map(parseDocument),
        removeAssetsExcept: fileNames => invoke('library:removeAssetsExcept', [...fileNames]),
        earlier: {
            listManifests: async () => (await invoke('library:listEarlierManifests')).map(parseDocument),
            readChapter: async (gameId, chapterId) => parseDocument(await invoke('library:readEarlierChapter', gameId, chapterId)),
            removeGame: gameId => invoke('library:removeEarlierGame', gameId),
        },
    }
}
