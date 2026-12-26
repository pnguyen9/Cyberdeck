/**
 * The shelf of samples built into Datajack: where each stands in the profile's library, adding or
 * updating one, and what its card says of it after.
 */

import { isHosted, sampleInLanguage, type HowItRuns, type Locale, type SampleIndexEntry, type SampleLoader } from '@cyberdeck/stage'
import { computed, nextTick, ref, shallowReadonly, shallowRef, type Ref } from 'vue'
import { describeSampleReport } from '../i18n/librarySentences'
import type { Messages } from '../i18n/messages'
import type { GameLibrary, LibraryEntry } from '../model/gameLibrary'
import type { SampleReport } from '../model/libraryReports'
import type { LibraryScreen } from './libraryScreen'
import { SampleNotLoaded, sampleState, type SampleRecord, type SampleState } from '../model/sampleShelf'
import { installSample } from './sampleRecord'

export interface SampleShelfDependencies {
    samples: readonly SampleIndexEntry[]
    entries: Readonly<Ref<readonly LibraryEntry[]>>
    /** Whether the library was read: until then, nothing tells which samples are in it. */
    isLoaded: Readonly<Ref<boolean>>
    library: () => Pick<GameLibrary, 'install'>
    /** What the shelf installed in each profile's library. */
    record: Pick<SampleRecord, 'read' | 'write'>
    loadSample: SampleLoader
    profileId: () => string
    /**
     * How Datajack runs, and asking its host for a new version, which may have the sample missing.
     * Null when nothing tells.
     */
    about: { howItRuns: HowItRuns; recheckNewVersion: () => void } | null
    messages: () => Messages['library']
    /** Datajack's language, which lists of chapters are joined in and the samples are described in. */
    locale: () => Locale
    describeError: (error: unknown) => string
    refresh: () => Promise<void>
    screen: Pick<LibraryScreen, 'focusSampleReport'>
}

/** What a sample's card says of its last installation, worded. */
export interface ShownSampleReport {
    sampleId: string
    text: string
    isError: boolean
    /** The sample's files could not be had: the card tells how to get them. */
    notLoaded: boolean
}

export function useSampleShelf(dependencies: SampleShelfDependencies) {
    const { samples, entries, isLoaded, record, profileId, about, messages, describeError, screen } = dependencies
    /** What the shelf installed, read again after each installation. */
    const installed = ref(record.read(profileId()))
    /** The sample being loaded, whose button waits. */
    const loadingSampleId = ref<string | null>(null)
    /** What the shelf says of the last installation, by the sample's card, where the player is looking. */
    const report = shallowRef<SampleReport | null>(null)

    /** The words of a sample's button, which wait while the sample installs. */
    function sampleButtonLabel(state: SampleState, isLoading: boolean): string {
        if (isLoading) {
            return messages().installing
        }
        return state === 'add' ? messages().addToLibrary : messages().updateSample
    }

    /** The samples with where each stands, none until the library was read: one installed would be offered as if it were not. */
    const shelf = computed(() => {
        if (!isLoaded.value) {
            return []
        }
        const libraryIds = new Set(entries.value.map(entry => entry.id))

        return samples.map(sample => {
            const state = sampleState(sample, libraryIds, installed.value)

            const isLoading = loadingSampleId.value === sample.id

            return { sample: sampleInLanguage(sample, dependencies.locale()), state, buttonLabel: sampleButtonLabel(state, isLoading) }
        })
    })
    const shownReport = computed((): ShownSampleReport | null => {
        const last = report.value

        return last === null ? null : {
            sampleId: last.sampleId,
            text: describeSampleReport(last, { text: messages(), locale: dependencies.locale() }, describeError),
            isError: last.kind !== 'installed',
            notLoaded: last.kind === 'notLoaded',
        }
    })

    async function reportOf(sample: SampleIndexEntry): Promise<SampleReport> {
        try {
            const outcome = await installSample(dependencies.library(), record, dependencies.loadSample, sample, profileId())

            return { kind: 'installed', sampleId: sample.id, outcome }
        } catch (error) {
            if (!(error instanceof SampleNotLoaded)) {
                return { kind: 'failed', sampleId: sample.id, error }
            }
            const isOnHost = about !== null && isHosted(about.howItRuns)

            if (isOnHost) {
                // This page may be an older release, kept on the device, whose sample the host has since dropped.
                about.recheckNewVersion()
            }
            return { kind: 'notLoaded', sampleId: sample.id, sample, isOnHost }
        }
    }

    async function add(sample: SampleIndexEntry) {
        loadingSampleId.value = sample.id
        report.value = null
        report.value = await reportOf(sample)
        installed.value = record.read(profileId())
        loadingSampleId.value = null
        await dependencies.refresh()
        // The button may be gone, a label in its place: the report takes the focus.
        await nextTick()
        screen.focusSampleReport(sample.id)
    }

    return { shelf, loadingSampleId: shallowReadonly(loadingSampleId), report: shallowReadonly(report), shownReport, add }
}
