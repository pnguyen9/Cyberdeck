import { computed, shallowRef } from 'vue'
import type { OpenProject } from './session/openProject'

export interface OpenedProjectDependencies {
    /** Opens the project, rejecting when it cannot be. */
    open: () => Promise<OpenProject>
    /** Says why the project could not be opened, in the editor's words of the moment. */
    failureMessage: (error: unknown) => string
}

/** A project being opened: the project once open, or why it could not be. Opening starts at once. */
export function useOpenedProject(dependencies: OpenedProjectDependencies) {
    const open = shallowRef<OpenProject | null>(null)
    const failure = shallowRef<{ error: unknown } | null>(null)
    const errorMessage = computed(() => failure.value === null ? null : dependencies.failureMessage(failure.value.error))

    async function openProject() {
        try {
            open.value = await dependencies.open()
        } catch (error) {
            failure.value = { error }
        }
    }

    const opening = openProject()

    return { open, errorMessage, opening }
}
