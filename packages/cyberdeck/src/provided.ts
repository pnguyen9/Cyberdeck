/** Reads what a composition root (App, ProjectEditor) provides to the components under it, failing loudly when a caller runs outside it. */

import { inject, type InjectionKey } from 'vue'

/** Where callers of the parts of an open project must run. */
export const INSIDE_PROJECT = 'an editor tab must be inside a project'
/** Where callers of what the application provides must run. */
export const INSIDE_APP = 'a screen must be inside the application'

/**
 * The value under `key`. When nothing provides it, the error thrown names it by `what`, and says by
 * `inside` where callers must run.
 */
export function injectProvided<Value>(key: InjectionKey<Value>, what: string, inside: string): Value {
    const value = inject(key)

    if (value === undefined) {
        throw new Error(`No ${what} provided: ${inside}`)
    }
    return value
}
