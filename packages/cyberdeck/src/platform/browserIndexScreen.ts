import type { IndexScreen } from '../projects/useIndexTab'

/** The Index as the browser draws it, over the entries of its names, known by their keys. */
export function createBrowserIndexScreen(nameEntry: (key: string) => HTMLElement | undefined): IndexScreen {
    return {
        revealName: key => nameEntry(key)?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
    }
}
