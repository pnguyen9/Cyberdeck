import { createInvoke } from '@cyberdeck/desktop/invoke'
import type { DesktopBridge } from '../../shared/bridge'
import { LibraryNotStoredError } from '../model/gameLibrary'
import type { GamesFolder } from '../model/folderGames'

/**
 * The desktop player's games folders, reached through the preload bridge: the main process finds them, looks through
 * them and reads their archives. A call the main process fails is a `LibraryNotStoredError`, as for the library.
 */
export function createDesktopGamesFolder(bridge: DesktopBridge): GamesFolder {
    const read = createInvoke(bridge, () => new LibraryNotStoredError('notRead'))
    const change = createInvoke(bridge, () => new LibraryNotStoredError('notStored'))

    return {
        scan: () => read('gamesFolder:scan'),
        // Crossing processes, the bytes may arrive in a view of a larger buffer: copied into their own.
        read: async file => new Uint8Array(await read('gamesFolder:read', file.source, file.path)),
        open: () => read('gamesFolder:open'),
        trash: file => change('gamesFolder:trash', file.path),
    }
}
