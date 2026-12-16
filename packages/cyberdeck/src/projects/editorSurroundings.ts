import { injectProvided } from '@cyberdeck/stage'
import type { PageLayout } from '@cyberdeck/core'
import type { Scheduler } from '@cyberdeck/stage'
import { provide, type InjectionKey } from 'vue'
import { INSIDE_PROJECT } from '../provided'

/** The date the work on the open project is dated with: its edits, backups and exports. */
export type EditorClock = () => Date

/**
 * How much wider than the text box's font a font file draws text, its bytes given. Pages in it are
 * cut by this.
 */
export type FontWidthMeasurer = (bytes: Uint8Array<ArrayBuffer>) => Promise<number>

/**
 * Has the page ask before it is closed or reloaded whenever `hasChanges` says there is unsaved work.
 * Returns what stops asking.
 */
export type CloseWarning = (hasChanges: () => boolean) => () => void

/** Links to files made in the page, which the author downloads by following them. */
export interface DownloadLinks {
    /** A link to a file holding `content`, of the media type given, with the file's size in bytes. */
    create: (content: Uint8Array<ArrayBuffer> | string, mediaType: string) => { url: string; byteSize: number }
    /** Lets go of the file a link held. */
    revoke: (url: string) => void
}

/** What the tabs of an open project work with, given by the application's root. */
export interface EditorSurroundings {
    now: EditorClock
    /** The timers of the tabs. */
    scheduler: Scheduler
    /** The text box's measures, which pages are cut by. */
    textboxLayout: PageLayout
    measureFontWidth: FontWidthMeasurer
    warnBeforeClosing: CloseWarning
    downloadLinks: DownloadLinks
}

const EDITOR_SURROUNDINGS: InjectionKey<EditorSurroundings> = Symbol('editor surroundings')

export function provideEditorSurroundings(surroundings: EditorSurroundings): void {
    provide(EDITOR_SURROUNDINGS, surroundings)
}

export function useEditorSurroundings(): EditorSurroundings {
    return injectProvided(EDITOR_SURROUNDINGS, 'editor surroundings', INSIDE_PROJECT)
}
