import type { SampleIndexEntry, SampleLoader } from '@cyberdeck/stage'
import { samples } from 'virtual:samples'
import type { GameLibrary, InstallOutcome } from './gameLibrary'
import { SampleNotLoaded, type SampleRecord } from './sampleShelf'

/** The samples built into Datajack, in the order the shelf shows them. */
export const builtInSamples: readonly SampleIndexEntry[] = samples

/**
 * Loads a sample and installs it in the profile's library, as a game downloaded would be, and notes
 * in `record` what was installed. An archive older than what the library has only adds what is
 * missing, so it is not noted: the sample is still offered as an update.
 */
export async function installSample(
    library: GameLibrary,
    record: SampleRecord,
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
