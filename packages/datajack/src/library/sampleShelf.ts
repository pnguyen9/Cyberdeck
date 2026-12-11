import type { SampleIndexEntry, SampleLoader } from '@cyberdeck/stage'
import { readStoredJson, sampleGameId, writeStoredJson } from '@cyberdeck/stage'
import type { GameLibrary, InstallOutcome } from './gameLibrary'

/**
 * Where a sample stands on the shelf: not in the library (`add`), in it with the content built into
 * Datajack (`inLibrary`), or in it with other content (`update`).
 */
export type SampleState = 'add' | 'inLibrary' | 'update'

/** The content installed from the shelf, sample by sample: its hash, as the index gives it. */
export type InstalledSamples = Readonly<Record<string, string>>

/**
 * A sample installed that the shelf has no record of, such as one installed from a downloaded
 * archive, is offered the update: installing over it only merges, and keeps the saves.
 */
export function sampleState(
    sample: Pick<SampleIndexEntry, 'id' | 'hash'>,
    libraryIds: ReadonlySet<string>,
    installed: InstalledSamples,
): SampleState {
    if (!libraryIds.has(sampleGameId(sample.id))) {
        return 'add'
    }
    return installed[sample.id] === sample.hash ? 'inLibrary' : 'update'
}

/** The sample's files could not be loaded: unlike an install that fails, the message to give is about getting them. */
export class SampleNotLoaded extends Error {}

export const SAMPLES_KEY = 'datajack:samples'

export type SampleRecord = ReturnType<typeof createSampleRecord>

/**
 * What the shelf installed for each profile, kept in a `Storage` (`localStorage`). Each profile keeps
 * its own copy of a sample, so the record is `{ <profile>: { <sample>: <hash> } }`.
 *
 * Datajack versions from before each profile had its own library wrote `{ <sample>: <hash> }`. Once
 * the games installed then have gone to the profiles there were (`adoptEarlier`), that record becomes
 * each profile's own and is dropped. Until then, it stands for any profile that has no record.
 *
 * If the record cannot be read or written, the shelf offers updates.
 */
export function createSampleRecord(storage: () => Storage) {
    const readAll = (): Record<string, unknown> => {
        const value = readStoredJson(storage, SAMPLES_KEY)

        return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {}
    }
    const hashesIn = (value: object): InstalledSamples =>
        Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))

    return {
        read(profileId: string): InstalledSamples {
            const all = readAll()
            const own = all[profileId]

            return typeof own === 'object' && own !== null ? hashesIn(own) : hashesIn(all)
        },
        /** The earlier record given to the profiles that received the games installed then, and dropped. */
        adoptEarlier(profileIds: readonly string[]) {
            const all = readAll()
            const earlier = hashesIn(all)

            if (Object.keys(earlier).length === 0) {
                return
            }
            const owned = Object.fromEntries(Object.entries(all).filter(([, value]) => typeof value === 'object' && value !== null))

            // When storage refuses, the record stays as it was and is tried again at the next start.
            writeStoredJson(storage, SAMPLES_KEY, { ...Object.fromEntries(profileIds.map(profileId => [profileId, earlier])), ...owned })
        },
        /** What a profile file says the shelf installed for its profile. */
        replace(profileId: string, installed: InstalledSamples) {
            // Without a record, the samples are offered again as updates: harmless.
            writeStoredJson(storage, SAMPLES_KEY, { ...readAll(), [profileId]: installed })
        },
        write(profileId: string, sampleId: string, hash: string) {
            // Without a record, the sample is offered again as an update: harmless.
            writeStoredJson(storage, SAMPLES_KEY, { ...readAll(), [profileId]: { ...this.read(profileId), [sampleId]: hash } })
        },
    }
}

/**
 * Loads a sample and installs it in the profile's library, as a game downloaded would be, and notes
 * in `record` what was installed. An archive older than what the library has only adds what is
 * missing, so it is not noted: the sample is still offered as an update.
 */
export async function installSample(
    library: Pick<GameLibrary, 'install'>,
    record: Pick<SampleRecord, 'write'>,
    loadSample: SampleLoader,
    sample: SampleIndexEntry,
    profileId: string,
): Promise<InstallOutcome> {
    const bytes = await loadSample(sample).catch((error: unknown) => {
        throw new SampleNotLoaded(error instanceof Error ? error.message : String(error))
    })
    const outcome = await library.install(bytes, profileId)

    if (!outcome.wasOlder) {
        record.write(profileId, sample.id, sample.hash)
    }
    return outcome
}
