/**
 * The shelf of samples built into Datajack: where each stands in the profile's library, adding or
 * updating one, and what its card says of it after.
 */

import type { SampleIndexEntry } from '@cyberdeck/stage'
import { computed, nextTick, ref, shallowReadonly, shallowRef, type Ref } from 'vue'
import type { InstallOutcome, LibraryEntry } from './gameLibrary'
import type { SampleReport } from './libraryReports'
import type { LibraryScreen } from './libraryScreen'
import { SampleNotLoaded, sampleState, type InstalledSamples } from './sampleShelf'

export interface SampleShelfDependencies {
    samples: readonly SampleIndexEntry[]
    entries: Readonly<Ref<readonly LibraryEntry[]>>
    /** Loads the sample and installs it in the profile's library, noting what the shelf installed. */
    install: (sample: SampleIndexEntry) => Promise<InstallOutcome>
    /** What the shelf installed so far in the profile's library. */
    installed: () => InstalledSamples
    /** Whether Datajack runs from a host, and asking that host for a new version, which may have the sample missing. */
    newVersion: { isOnHost: () => boolean; check: () => void }
    refresh: () => Promise<void>
    screen: Pick<LibraryScreen, 'focusSampleReport'>
}

export function useSampleShelf(dependencies: SampleShelfDependencies) {
    const { samples, entries, newVersion, screen } = dependencies
    /** What the shelf installed, read again after each installation. */
    const record = ref(dependencies.installed())
    /** The sample being loaded, whose button waits. */
    const loadingSampleId = ref<string | null>(null)
    /** What the shelf says of the last installation, by the sample's card, where the player is looking. */
    const report = shallowRef<SampleReport | null>(null)
    const shelf = computed(() => {
        const libraryIds = new Set(entries.value.map(entry => entry.id))

        return samples.map(sample => ({ sample, state: sampleState(sample, libraryIds, record.value) }))
    })

    async function add(sample: SampleIndexEntry) {
        loadingSampleId.value = sample.id
        report.value = null

        try {
            report.value = { kind: 'installed', sampleId: sample.id, outcome: await dependencies.install(sample) }
        } catch (error) {
            if (error instanceof SampleNotLoaded) {
                const isOnHost = newVersion.isOnHost()

                report.value = { kind: 'notLoaded', sampleId: sample.id, sampleName: sample.name, isOnHost }

                if (isOnHost) {
                    // This page may be an older release, kept on the device, whose sample the host has since dropped.
                    newVersion.check()
                }
            } else {
                report.value = { kind: 'failed', sampleId: sample.id, error }
            }
        }
        record.value = dependencies.installed()
        loadingSampleId.value = null
        await dependencies.refresh()
        // The button may be gone, a label in its place: the report takes the focus.
        await nextTick()
        screen.focusSampleReport(sample.id)
    }

    return { shelf, loadingSampleId: shallowReadonly(loadingSampleId), report: shallowReadonly(report), add }
}
