import type { IndexScreen } from '../projects/useIndexTab'

/** The Index as the browser draws it, over the entries of its names, known by their keys, and the field renaming one, its name selected. */
export function createBrowserIndexScreen(nameEntry: (key: string) => HTMLElement | undefined, renameField: () => HTMLInputElement | undefined): IndexScreen {
    return {
        revealName: key => nameEntry(key)?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
        focusRenameField: () => {
            renameField()?.focus()
            renameField()?.select()
        },
    }
}
