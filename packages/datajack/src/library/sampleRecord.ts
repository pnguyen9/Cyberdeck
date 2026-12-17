import { isRecord } from '@cyberdeck/core'
import type { SampleIndexEntry, SampleLoader } from '@cyberdeck/stage'
import { readStoredJson, writeStoredJson } from '@cyberdeck/stage'
import type { GameLibrary, InstallOutcome } from '../model/gameLibrary'
import { SAMPLES_KEY, SampleNotLoaded, type InstalledSamples, type SampleRecord } from '../model/sampleShelf'

/** The shelf's record, kept in a `Storage` (`localStorage`) under `SAMPLES_KEY`. */
export function createSampleRecord(storage: () => Storage): SampleRecord {
    const readAll = (): Record<string, unknown> => {
        const value = readStoredJson(storage, SAMPLES_KEY)

        return isRecord(value) ? value : {}
    }
    const hashesIn = (value: object): InstalledSamples =>
        Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
    const read = (profileId: string): InstalledSamples => {
        const all = readAll()
        const own = all[profileId]

        return typeof own === 'object' && own !== null ? hashesIn(own) : hashesIn(all)
    }

    return {
        read,
        adoptEarlier: profileIds => {
            const all = readAll()
            const earlier = hashesIn(all)

            if (Object.keys(earlier).length === 0) {
                return
            }
            const owned = Object.fromEntries(Object.entries(all).filter(([, value]) => typeof value === 'object' && value !== null))

            // When storage refuses, the record stays as it was and is tried again at the next start.
            writeStoredJson(storage, SAMPLES_KEY, { ...Object.fromEntries(profileIds.map(profileId => [profileId, earlier])), ...owned })
        },
        replace: (profileId, installed) => {
            // Without a record, the samples are offered again as updates: harmless.
            writeStoredJson(storage, SAMPLES_KEY, { ...readAll(), [profileId]: installed })
        },
        write: (profileId, sampleId, hash) => {
            // Without a record, the sample is offered again as an update: harmless.
            writeStoredJson(storage, SAMPLES_KEY, { ...readAll(), [profileId]: { ...read(profileId), [sampleId]: hash } })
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
