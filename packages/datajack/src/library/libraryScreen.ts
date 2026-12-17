import type { QuestionAction } from './questionAction'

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

/** The elements of the library the focus goes to or the grid is measured on, once the view has drawn them. */
export interface LibraryScreenElements {
    gameList: () => HTMLElement | null
    card: (gameId: string) => HTMLElement | undefined
    /** The Cancel of the question asked on the open panel. */
    cancel: () => HTMLElement | undefined
    asking: (action: QuestionAction) => HTMLElement | undefined
    sampleReport: (sampleId: string) => HTMLElement | undefined
}

/** Makes the library screen over the view's elements. */
export type LibraryScreenFactory = (elements: LibraryScreenElements) => LibraryScreen

/** The files and links of the library's page, read off the events its view hands over. */
export interface LibraryPageFiles {
    /**
     * The files picked in a file field, which is then emptied: the same file picked again, such as a
     * game removed then installed anew, is a new pick.
     */
    picked: (event: Event) => File[]
    /** The files dropped on the screen. */
    dropped: (event: DragEvent) => File[]
    /**
     * A link made as it is followed, such as a file to download: points it at `url` before the
     * browser follows it, or stops it when there is nothing to follow.
     */
    followLink: (event: MouseEvent, url: string | null) => void
}
