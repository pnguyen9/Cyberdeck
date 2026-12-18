import { parseProgress, parseSave } from '@cyberdeck/core'
import { createInvoke, parseDocument } from '@cyberdeck/desktop/invoke'
import { PROGRESS_SLOT, slotsErased, type SaveStore } from '@cyberdeck/stage'
import type { DesktopBridge } from '../../shared/bridge'
import { ProfileFilesError, ProfilesNotKeptError, type ProfileFilesCode, type ProfileStore } from '../model/profileStore'

/**
 * Profiles and saves of the desktop player: files on the disk, reached through the preload bridge.
 * A change to the profiles the main process fails is a `ProfilesNotKeptError`, as in the browser:
 * the names and folders it would refuse, the profiles screen refuses first. Any other call it fails
 * is a `ProfileFilesError`; a save it cannot read or write is no save, as in the browser.
 */
export function createDesktopProfileStore(bridge: DesktopBridge): ProfileStore {
    const failing = (code: ProfileFilesCode) => createInvoke(bridge, () => new ProfileFilesError(code))
    const read = failing('profilesNotRead')
    const choose = failing('folderNotChosen')
    const readSaves = failing('savesNotRead')
    const writeSave = failing('savesNotWritten')
    const erase = failing('savesNotErased')
    const keep = createInvoke(bridge, () => new ProfilesNotKeptError())

    return {
        choosesSaveFolder: true,
        list: () => read('profiles:list'),
        defaultSaveFolder: name => read('profiles:defaultSaveFolder', name),
        chooseFolder: locale => choose('profiles:chooseFolder', locale),
        create: (name, saveFolder) => keep('profiles:create', name, saveFolder),
        rename: (profileId, name) => keep('profiles:rename', profileId, name),
        remove: profileId => keep('profiles:remove', profileId),
        use: profileId => keep('profiles:use', profileId),
        savedGames: profileId => readSaves('saves:games', profileId),
        changeSaveFolder: (profileId, saveFolder) => keep('profiles:changeSaveFolder', profileId, saveFolder),
        saveStore: (profileId): SaveStore => {
            const readJson = async (gameId: string, slot: string): Promise<unknown> => {
                try {
                    return parseDocument(await readSaves('saves:read', profileId, gameId, slot))
                } catch {
                    return null
                }
            }
            const writeJson = async (gameId: string, slot: string, value: unknown) => {
                try {
                    await writeSave('saves:write', profileId, gameId, slot, JSON.stringify(value, null, 2))
                    return true
                } catch {
                    return false
                }
            }

            return {
                read: async (gameId, slot) => parseSave(await readJson(gameId, slot)),
                write: (gameId, slot, save) => writeJson(gameId, slot, save),
                eraseAll: () => erase('saves:eraseAll', profileId),
                eraseGame: (gameId, erased) => erase('saves:erase', profileId, gameId, slotsErased(erased)),
                readProgress: async gameId => parseProgress(await readJson(gameId, PROGRESS_SLOT)),
                writeProgress: (gameId, progress) => writeJson(gameId, PROGRESS_SLOT, progress),
            }
        },
    }
}
