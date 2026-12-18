import type { ProjectHeaderElements, ProjectHeaderScreen } from '../projects/projectHeaderScreen'

/** The editor's header as the browser draws it, over the view's elements. */
export function createBrowserProjectHeaderScreen(elements: ProjectHeaderElements): ProjectHeaderScreen {
    return {
        focusNameField: () => {
            const field = elements.nameField()

            field?.focus()
            field?.select()
        },
        focusRenameButton: () => elements.renameButton()?.focus(),
    }
}
