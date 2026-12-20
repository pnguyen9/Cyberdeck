import { injectProvided, INSIDE_APP, type SampleIndexEntry } from '@cyberdeck/stage'
import { provide, type InjectionKey } from 'vue'
import type { GamesFolder, TakenFilesRecord } from '../model/folderGames'
import type { LibraryPageFiles, LibraryScreenFactory } from './libraryScreen'
import type { GalleryScreenFactory } from './useGallery'

/** What the library's views draw on, given by the application's root. */
export interface LibrarySurroundings {
    libraryScreen: LibraryScreenFactory
    galleryScreen: GalleryScreenFactory
    pageFiles: LibraryPageFiles
    /** The samples the shelf offers, in the order it shows them. */
    samples: readonly SampleIndexEntry[]
    /** The games folders the desktop player installs from, and what each profile took from them. Null in a browser. */
    gamesFolder: { folder: GamesFolder; record: TakenFilesRecord } | null
}

const LIBRARY_SURROUNDINGS: InjectionKey<LibrarySurroundings> = Symbol('library surroundings')

export function provideLibrarySurroundings(surroundings: LibrarySurroundings): void {
    provide(LIBRARY_SURROUNDINGS, surroundings)
}

export function useLibrarySurroundings(): LibrarySurroundings {
    return injectProvided(LIBRARY_SURROUNDINGS, 'library surroundings', INSIDE_APP)
}
