/** What the layers around the scene take from the stage as it stands: the cover a fade draws and the music heard. */

import type { StageCatalog, StageState } from '@cyberdeck/core'
import { coverColour } from './stageDrawing'
import type { ViewWindow } from './framedLayout'
import { STAGE_WIDTH } from '../shared/textboxLayout'

/** The cover over the scene: hidden without one, faded in or out over the time the fade takes. */
export function coverStyle(stage: StageState): Record<string, string | number> {
    return {
        background: coverColour(stage.cover),
        opacity: stage.cover === null ? 0 : 1,
        transitionDuration: `${String(stage.coverFadeMs)}ms`,
    }
}

/** The music's file. Null without music, or while the music has no file. */
export function musicUrlOf(stage: StageState, catalog: Pick<StageCatalog, 'musicUrl'>): string | null {
    return stage.musicId === null ? null : catalog.musicUrl(stage.musicId)
}

/** The music heard: its file, and for a track played once, how many such tracks came in a row, 0 for one in a loop. */
export interface MusicHeard {
    url: string | null
    once: number
}

export function musicHeardOf(stage: StageState, catalog: Pick<StageCatalog, 'musicUrl'>): MusicHeard {
    return { url: musicUrlOf(stage, catalog), once: stage.musicOnce ?? 0 }
}

/**
 * Where the scene is drawn: over the whole stage, back to its size within the interface's smaller one; or inside a
 * framed view's window, in the interface's pixels, scaled down to fit it.
 */
export function sceneStyle(interfaceScale: number, viewWindow: ViewWindow | null): Record<string, string | number> {
    return viewWindow === null
        ? { scale: 1 / interfaceScale }
        : { translate: `${String(viewWindow.left)}px ${String(viewWindow.top)}px`, scale: viewWindow.width / STAGE_WIDTH }
}
