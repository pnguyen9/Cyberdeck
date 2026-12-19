import { isHosted, sampleInLanguage, type HowItRuns, type Locale, type SampleIndexEntry } from '@cyberdeck/stage'
import { computed, shallowRef } from 'vue'
import type { Messages } from '../i18n/messages'

export interface SampleCardsDependencies {
    samples: readonly SampleIndexEntry[]
    /** How the application runs, and its new version asked for again. Null without the About panel. */
    about: { howItRuns: HowItRuns; recheckNewVersion: () => void } | null
    locale: () => Locale
    messages: () => Pick<Messages['projects'], 'sampleNotLoaded'>
}

/**
 * What the samples' cards on the projects screen say: each sample's name and description in the editor's language,
 * and, by the card of a sample that could not be loaded, why.
 */
export function useSampleCards(dependencies: SampleCardsDependencies) {
    const { samples, about, messages, locale } = dependencies
    /** The sample that could not be loaded, said by its card; on a host, the page may be out of date. */
    const notLoaded = shallowRef<{ sample: SampleIndexEntry; isOnHost: boolean } | null>(null)
    /** What went wrong with a sample, said by its card. */
    const sampleError = computed(() => {
        if (notLoaded.value === null) {
            return null
        }
        const { sample, isOnHost } = notLoaded.value
        const notLoadedText = isOnHost ? messages().sampleNotLoaded.online : messages().sampleNotLoaded.offline

        return { sampleId: sample.id, text: notLoadedText({ name: sampleInLanguage(sample, locale()).name }) }
    })
    /**
     * Each sample with the words its card shows in the editor's language. A project made from it is named after its
     * English name, the game's own, which `sample` keeps.
     */
    const shelf = computed(() => samples.map(sample => ({ sample, shown: sampleInLanguage(sample, locale()) })))

    /** Says the sample could not be loaded, and on a host, asks it whether this page is out of date. */
    function sayNotLoaded(sample: SampleIndexEntry) {
        const isOnHost = about !== null && isHosted(about.howItRuns)

        notLoaded.value = { sample, isOnHost }

        if (isOnHost) {
            // This page may be an older release, kept on the device, whose sample the host no longer has.
            about.recheckNewVersion()
        }
    }

    return { shelf, sampleError, sayNotLoaded, clearNotLoaded: () => { notLoaded.value = null } }
}
