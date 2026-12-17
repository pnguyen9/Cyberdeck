/** What the layers around the scene take from the stage as it stands: the cover a fade draws and the music heard. */

import type { StageCatalog, StageState } from '@cyberdeck/core'
import { coverColour } from './stageDrawing'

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
