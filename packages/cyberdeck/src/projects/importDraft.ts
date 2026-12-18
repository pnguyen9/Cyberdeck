/** The text being prepared for import, kept while the author visits other tabs of the project. */

import { injectProvided } from '@cyberdeck/stage'
import { provide, ref, type InjectionKey, type Ref } from 'vue'
import { INSIDE_PROJECT } from './session/provided'

export interface ImportDraft {
    text: string
    /** The file the text came from, when it came from one. */
    fileName: string | null
}

export function createImportDraft(): Ref<ImportDraft> {
    return ref<ImportDraft>({ text: '', fileName: null })
}

const IMPORT_DRAFT: InjectionKey<Ref<ImportDraft>> = Symbol('import draft')

export function provideImportDraft(draft: Ref<ImportDraft>): void {
    provide(IMPORT_DRAFT, draft)
}

export function useImportDraft(): Ref<ImportDraft> {
    return injectProvided(IMPORT_DRAFT, 'import draft', INSIDE_PROJECT)
}
