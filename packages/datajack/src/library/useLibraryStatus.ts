import type { Locale } from '@cyberdeck/stage'
import { computed, shallowReadonly, shallowRef } from 'vue'
import { describeLibraryProblem, describeLibraryStatus } from '../i18n/librarySentences'
import type { Messages } from '../i18n/messages'
import type { LibraryProblem, LibraryStatus } from '../model/libraryReports'
import type { PinOutcome } from '../model/profileReports'

export interface LibraryStatusDependencies {
    messages: () => Messages['library']
    /** The PIN dialog's words, which tell what it did to the profile's PIN. */
    pinMessages: () => Messages['pin']
    locale: () => Locale
    describeError: (error: unknown) => string
}

/**
 * The library's status line, kept as codes and said in the current language: what went well, and what
 * went wrong, each shown until it is replaced or cleared.
 */
export function useLibraryStatus(dependencies: LibraryStatusDependencies) {
    const { messages, pinMessages, locale, describeError } = dependencies
    const status = shallowRef<LibraryStatus | null>(null)
    const problem = shallowRef<LibraryProblem | null>(null)
    /** What went well, worded for the player. */
    const statusText = computed(() => status.value === null
        ? null
        : describeLibraryStatus(status.value, { text: messages(), pin: pinMessages(), locale: locale() }))
    /** What went wrong, worded for the player. */
    const problemText = computed(() => problem.value === null
        ? null
        : describeLibraryProblem(problem.value, { text: messages(), locale: locale() }, describeError))

    const tell = (shown: LibraryStatus | null) => void (status.value = shown)
    const fail = (shown: LibraryProblem) => void (problem.value = shown)

    function clear() {
        status.value = null
        problem.value = null
    }

    /** What the PIN dialog did, told in place of anything the line said. */
    function tellPin(outcome: PinOutcome | null) {
        clear()
        tell(outcome === null ? null : { kind: 'pin', outcome })
    }

    return {
        status: shallowReadonly(status),
        problem: shallowReadonly(problem),
        statusText,
        problemText,
        tell,
        fail,
        clear,
        tellPin,
    }
}

/** What the library's flows report through. */
export type LibraryStatusLine = ReturnType<typeof useLibraryStatus>
