/** The editor's header as drawn: where the keyboard's focus goes while the project is renamed. */
export interface ProjectHeaderScreen {
    /** Puts the focus in the name field, its text selected, to be typed over. */
    focusNameField: () => void
    /** Gives the focus back to the button that starts renaming. */
    focusRenameButton: () => void
}

/** The elements of the header the focus moves to, once the view has drawn them. */
export interface ProjectHeaderElements {
    nameField: () => HTMLInputElement | null
    renameButton: () => HTMLElement | null
}

/** Makes the header's screen over the view's elements. */
export type ProjectHeaderScreenFactory = (elements: ProjectHeaderElements) => ProjectHeaderScreen
