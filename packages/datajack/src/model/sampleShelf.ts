import type { SampleIndexEntry } from '@cyberdeck/stage'
import { sampleGameId } from '@cyberdeck/stage'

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

/**
 * What the shelf installed for each profile. Each profile keeps its own copy of a sample, so the
 * record is `{ <profile>: { <sample>: <hash> } }`.
 *
 * Datajack versions from before each profile had its own library wrote `{ <sample>: <hash> }`. Once
 * the games installed then have gone to the profiles there were (`adoptEarlier`), that record becomes
 * each profile's own and is dropped. Until then, it stands for any profile that has no record.
 *
 * If the record cannot be read or written, the shelf offers updates.
 */
export interface SampleRecord {
    read: (profileId: string) => InstalledSamples
    /** The earlier record given to the profiles that received the games installed then, and dropped. */
    adoptEarlier: (profileIds: readonly string[]) => void
    /** What a profile file says the shelf installed for its profile. */
    replace: (profileId: string, installed: InstalledSamples) => void
    write: (profileId: string, sampleId: string, hash: string) => void
}
