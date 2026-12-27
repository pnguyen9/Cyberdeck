import { injectProvided } from '@cyberdeck/stage'
import type { PageLayout } from '@cyberdeck/core'
import type { Scheduler } from '@cyberdeck/stage'
import { provide, type InjectionKey } from 'vue'
import type { ProjectHeaderScreenFactory } from './projectHeaderScreen'
import type { DownloadLinks } from './session/preparedDownload'
import { INSIDE_PROJECT } from './session/provided'
import type { SidewaysScrollFactory } from './sidewaysScroll'
import type { StoryboardDrag, StoryboardScreenFactory } from './storyboard/storyboardScreen'
import type { StoryLevelScreenFactory } from './storyboard/useStoryLevel'
import type { IndexScreenFactory } from './useIndexTab'
import type { StoryGraphPointer, StoryGraphScreenFactory } from './useStoryGraph'
import type { PictureSize } from '../model/pictureSize'

/** The date the work on the open project is dated with: its edits, backups and exports. */
export type EditorClock = () => Date

/**
 * How much wider than the text box's font a font file draws text, its bytes given. Pages in it are
 * cut by this.
 */
export type FontWidthMeasurer = (bytes: Uint8Array<ArrayBuffer>) => Promise<number>

/** The size of a picture, its file's bytes given. Null for a file that cannot be read. */
export type PictureMeasurer = (bytes: Uint8Array<ArrayBuffer>) => Promise<PictureSize | null>

/**
 * Has the page ask before it is closed or reloaded whenever `hasChanges` says there is unsaved work.
 * Returns what stops asking.
 */
export type CloseWarning = (hasChanges: () => boolean) => () => void

/** What the tabs of an open project work with, given by the application's root. */
export interface EditorSurroundings {
    now: EditorClock
    /** The timers of the tabs. */
    scheduler: Scheduler
    /** The text box's measures, which pages are cut by. */
    textboxLayout: PageLayout
    measureFontWidth: FontWidthMeasurer
    measurePicture: PictureMeasurer
    warnBeforeClosing: CloseWarning
    downloadLinks: DownloadLinks
    headerScreen: ProjectHeaderScreenFactory
    storyLevelScreen: StoryLevelScreenFactory
    storyGraphScreen: StoryGraphScreenFactory
    storyGraphPointer: StoryGraphPointer
    indexScreen: IndexScreenFactory
    storyboardScreen: StoryboardScreenFactory
    storyboardDrag: StoryboardDrag
    sidewaysScroll: SidewaysScrollFactory
}

const EDITOR_SURROUNDINGS: InjectionKey<EditorSurroundings> = Symbol('editor surroundings')

export function provideEditorSurroundings(surroundings: EditorSurroundings): void {
    provide(EDITOR_SURROUNDINGS, surroundings)
}

export function useEditorSurroundings(): EditorSurroundings {
    return injectProvided(EDITOR_SURROUNDINGS, 'editor surroundings', INSIDE_PROJECT)
}
