import type { QuestionAction } from './useLibraryGames'

/** What the library's presenters ask of the page: moving the focus, and how many columns the grid lays out. */
export interface LibraryScreen {
    focusCard: (gameId: string) => void
    /** The Cancel of the question asked on the open panel. */
    focusCancel: () => void
    /** The panel's button that asked the question. */
    focusAsking: (action: QuestionAction) => void
    /** What the shelf says of the sample last added, by its card. */
    focusSampleReport: (sampleId: string) => void
    /** The grid's columns, as the page's width lays them out: the arrows move by rows of them. */
    columnCount: () => number
}
