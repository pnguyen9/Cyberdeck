import { computed, shallowRef, type Ref } from 'vue'

/**
 * The message saying how the last command went, or why it failed. Both are worded each time they are shown, so that
 * they follow the editor's language: a success keeps its wording, a failure the error thrown.
 */
export interface OutcomeMessages {
    message: Readonly<Ref<string | null>>
    errorMessage: Readonly<Ref<string | null>>
    /** Shows the message `wording` words, in place of the last one. The error shown, if any, stays. */
    tell: (wording: () => string) => void
    /** Shows why the command failed, in place of the last error. The message shown, if any, stays. */
    fail: (error: unknown) => void
    clear: () => void
}

/** The messages of a screen, `describeError` wording what a failed command threw in the current language. */
export function createOutcomeMessages(describeError: (error: unknown) => string): OutcomeMessages {
    const said = shallowRef<(() => string) | null>(null)
    const failure = shallowRef<{ error: unknown } | null>(null)

    function clear() {
        said.value = null
        failure.value = null
    }

    return {
        message: computed(() => said.value?.() ?? null),
        errorMessage: computed(() => failure.value === null ? null : describeError(failure.value.error)),
        tell: wording => {
            said.value = wording
        },
        fail: error => {
            failure.value = { error }
        },
        clear,
    }
}
