import { injectProvided, INSIDE_APP } from '@cyberdeck/stage'
import { provide, type InjectionKey } from 'vue'
import type { LibraryPageFiles, LibraryScreenFactory } from './libraryScreen'
import type { GalleryScreenFactory } from './useGallery'

/** What the library's views draw on, given by the application's root. */
export interface LibrarySurroundings {
    libraryScreen: LibraryScreenFactory
    galleryScreen: GalleryScreenFactory
    pageFiles: LibraryPageFiles
}

const LIBRARY_SURROUNDINGS: InjectionKey<LibrarySurroundings> = Symbol('library surroundings')

export function provideLibrarySurroundings(surroundings: LibrarySurroundings): void {
    provide(LIBRARY_SURROUNDINGS, surroundings)
}

export function useLibrarySurroundings(): LibrarySurroundings {
    return injectProvided(LIBRARY_SURROUNDINGS, 'library surroundings', INSIDE_APP)
}
