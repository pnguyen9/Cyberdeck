import type { LibraryPageFiles, LibraryScreen, LibraryScreenElements } from '../library/libraryScreen'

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

/** The library's files and links as the browser hands them over: file fields, drops and anchors. */
export const browserLibraryPageFiles: LibraryPageFiles = {
    picked(event) {
        const input = event.target as HTMLInputElement
        const files = [...(input.files ?? [])]

        input.value = ''
        return files
    },
    dropped: event => [...(event.dataTransfer?.files ?? [])],
    followLink(event, url) {
        if (url === null) {
            event.preventDefault()
            return
        }
        const link = event.currentTarget as HTMLAnchorElement

        link.href = url
    },
}
