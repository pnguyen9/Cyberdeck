import { createInvoke, parseDocument } from '@cyberdeck/desktop/invoke'
import { INSTALLED_ASSETS_PATH, type DesktopBridge } from '../../shared/bridge'
import { LibraryNotStoredError, type LibraryStorage } from '../model/gameLibrary'

/**
 * Installed games as files in the desktop player's data folder, reached through the preload bridge.
 * Their assets are served under `origin`, the page's own. A call the main process fails is a
 * `LibraryNotStoredError`, as in the browser: `notRead` for a read, `notStored` for a change.
 */
export function createDesktopLibraryStorage(bridge: DesktopBridge, origin: string): LibraryStorage {
    const read = createInvoke(bridge, () => new LibraryNotStoredError('notRead'))
    const change = createInvoke(bridge, () => new LibraryNotStoredError('notStored'))

    return {
        listManifests: async profileId => (await read('library:listManifests', profileId)).map(parseDocument),
        readManifest: async (profileId, gameId) => parseDocument(await read('library:readManifest', profileId, gameId)),
        writeManifest: (profileId, gameId, manifest) => change('library:writeManifest', profileId, gameId, JSON.stringify(manifest, null, 2)),
        readChapter: async (profileId, gameId, chapterId) => parseDocument(await read('library:readChapter', profileId, gameId, chapterId)),
        writeChapter: (profileId, gameId, chapter) =>
            change('library:writeChapter', profileId, gameId, chapter.id, JSON.stringify(chapter, null, 2)),
        hasAsset: fileName => read('library:hasAsset', fileName),
        writeAsset: (fileName, bytes) => change('library:writeAsset', fileName, bytes),
        readAsset: async fileName => {
            const bytes = await read('library:readAsset', fileName)

            // Crossing processes, the bytes may arrive in a view of a larger buffer: copied into their own.
            return bytes === null ? null : new Uint8Array(bytes)
        },
        assetUrl: fileName => Promise.resolve(`${origin}${INSTALLED_ASSETS_PATH}${fileName}`),
        removeGame: (profileId, gameId) => change('library:removeGame', profileId, gameId),
        removeLibrary: profileId => change('library:removeLibrary', profileId),
        listAllManifests: async () => (await read('library:listAllManifests')).map(parseDocument),
        removeAssetsExcept: fileNames => change('library:removeAssetsExcept', [...fileNames]),
        earlier: {
            listManifests: async () => (await read('library:listEarlierManifests')).map(parseDocument),
            readChapter: async (gameId, chapterId) => parseDocument(await read('library:readEarlierChapter', gameId, chapterId)),
            removeGame: gameId => change('library:removeEarlierGame', gameId),
        },
    }
}
