import { isRecord } from '@cyberdeck/core'
import { readStoredJson, writeStoredJson } from '@cyberdeck/stage'
import type { TakenFile, TakenFiles, TakenFilesRecord } from '../model/folderGames'
import { takenFilesKey } from '../model/profileKeys'

const SOURCES: readonly unknown[] = ['own', 'steamDlc', 'workshop']

function isTakenFile(value: unknown): value is TakenFile {
    return isRecord(value)
        && SOURCES.includes(value.source)
        && typeof value.path === 'string'
        && typeof value.hash === 'string'
        && typeof value.gameId === 'string'
        && isRecord(value.game)
        && typeof value.game.name === 'string'
}

/** What each profile installed from the games folders, kept in a `Storage` (`localStorage`), one key per profile. */
export function createTakenFilesRecord(storage: () => Storage): TakenFilesRecord {
    return {
        read: profileId => {
            const value = readStoredJson(storage, takenFilesKey(profileId))

            return isRecord(value) ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, TakenFile] => isTakenFile(entry[1]))) : {}
        },
        write: (profileId, taken: TakenFiles) => {
            // Refused, the record stays as it was, and the next look installs the files again.
            writeStoredJson(storage, takenFilesKey(profileId), taken)
        },
    }
}
