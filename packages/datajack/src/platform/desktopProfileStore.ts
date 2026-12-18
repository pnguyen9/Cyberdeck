import { parseProgress, parseSave } from '@cyberdeck/core'
import { createInvoke, parseDocument } from '@cyberdeck/desktop/invoke'
import { PROGRESS_SLOT, slotsErased, type SaveStore } from '@cyberdeck/stage'
import type { DesktopBridge } from '../../shared/bridge'
import { isFolderTaken, type FolderTaken } from '../../shared/saveFolderChange'
import { ProfileFilesError, ProfilesNotKeptError, SaveFolderTakenError, type ProfileFilesCode, type ProfileStore } from '../model/profileStore'

/** The main process's answer, unless it refused the folder: then a `SaveFolderTakenError`. */
function unlessFolderTaken<Answer extends object>(answer: Answer | FolderTaken): Answer {
    if (isFolderTaken(answer)) {
        throw new SaveFolderTakenError()
    }
    return answer
}

/**
 * Profiles and saves of the desktop player: files on the disk, reached through the preload bridge.
 * A change to the profiles the main process fails is a `ProfilesNotKeptError`, as in the browser:
 * the names it would refuse, the profiles screen refuses first. A folder another profile saves in,
 * which only the main process can tell, it answers with a code, thrown as a `SaveFolderTakenError`.
 * Any other call it fails is a `ProfileFilesError`; a save it cannot read or write is no save, as
 * in the browser. A game's progress it cannot read is a `ProfileFilesError` too, told apart from a
 * game with no progress yet: whatever writes the progress back would otherwise write it over.
 */
export function createDesktopProfileStore(bridge: DesktopBridge): ProfileStore {
    const failing = (code: ProfileFilesCode) => createInvoke(bridge, () => new ProfileFilesError(code))
    const read = failing('profilesNotRead')
    const choose = failing('folderNotChosen')
    const readSaves = failing('savesNotRead')
    const readProgress = failing('progressNotRead')
    const writeSave = failing('savesNotWritten')
    const erase = failing('savesNotErased')
    const keep = createInvoke(bridge, () => new ProfilesNotKeptError())

    return {
        choosesSaveFolder: true,
        list: () => read('profiles:list'),
        defaultSaveFolder: name => read('profiles:defaultSaveFolder', name),
        chooseFolder: locale => choose('profiles:chooseFolder', locale),
        create: async (name, saveFolder) => unlessFolderTaken(await keep('profiles:create', name, saveFolder)),
        rename: (profileId, name) => keep('profiles:rename', profileId, name),
        remove: profileId => keep('profiles:remove', profileId),
        use: profileId => keep('profiles:use', profileId),
        savedGames: profileId => readSaves('saves:games', profileId),
        changeSaveFolder: async (profileId, saveFolder) => unlessFolderTaken(await keep('profiles:changeSaveFolder', profileId, saveFolder)),
        saveStore: (profileId): SaveStore => {
            const readSaveDocument = async (gameId: string, slot: string): Promise<unknown> => {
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
                read: async (gameId, slot) => parseSave(await readSaveDocument(gameId, slot)),
                write: (gameId, slot, save) => writeJson(gameId, slot, save),
                eraseAll: () => erase('saves:eraseAll', profileId),
                eraseGame: (gameId, erased) => erase('saves:erase', profileId, gameId, slotsErased(erased)),
                readProgress: async gameId => parseProgress(parseDocument(await readProgress('saves:read', profileId, gameId, PROGRESS_SLOT))),
                writeProgress: (gameId, progress) => writeJson(gameId, PROGRESS_SLOT, progress),
            }
        },
    }
}
