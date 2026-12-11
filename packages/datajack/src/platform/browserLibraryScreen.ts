import type { LibraryScreen } from '../library/libraryScreen'
import type { QuestionAction } from '../library/useLibraryGames'

/** The elements of the library the focus goes to or the grid is measured on, once the view has drawn them. */
export interface LibraryScreenElements {
    gameList: () => HTMLElement | null
    card: (gameId: string) => HTMLElement | undefined
    /** The Cancel of the question asked on the open panel. */
    cancel: () => HTMLElement | undefined
    asking: (action: QuestionAction) => HTMLElement | undefined
    sampleReport: (sampleId: string) => HTMLElement | undefined
}

/** The library as the browser draws it: the focus, and the grid's columns as its style lays them out. */
export function createBrowserLibraryScreen(elements: LibraryScreenElements): LibraryScreen {
    return {
        focusCard: gameId => elements.card(gameId)?.focus(),
        focusCancel: () => elements.cancel()?.focus(),
        focusAsking: action => elements.asking(action)?.focus(),
        focusSampleReport: sampleId => elements.sampleReport(sampleId)?.focus(),
        columnCount() {
            const list = elements.gameList()

            return list === null ? 1 : Math.max(getComputedStyle(list).gridTemplateColumns.split(' ').filter(track => track !== '').length, 1)
        },
    }
}

/**
 * A link made as it is followed, such as a file to download: points it at `url` before the browser
 * follows it, or stops it when there is nothing to follow.
 */
export function followLinkTo(event: MouseEvent, url: string | null) {
    if (url === null) {
        event.preventDefault()
        return
    }
    const link = event.currentTarget as HTMLAnchorElement

    link.href = url
}

/**
 * The files picked in a file field, which is then emptied: the same file picked again, such as a game
 * removed then installed anew, is a new pick.
 */
export function takePickedFiles(event: Event): File[] {
    const input = event.target as HTMLInputElement
    const files = [...(input.files ?? [])]

    input.value = ''
    return files
}

/** The files dropped on the screen. */
export function droppedFiles(event: DragEvent): File[] {
    return [...(event.dataTransfer?.files ?? [])]
}
