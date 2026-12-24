import type { StageCatalog, StageState } from '@cyberdeck/core'
import { provide, type InjectionKey } from 'vue'
import { injectProvided } from '../shared/provided'
import type { Scheduler } from '../ports/timers'
import type { AnimatedPictures, DecodedAnimation } from './animatedPictures'
import type { ViewCanvasPort } from './dungeonViews'
import type { SpriteFeet } from './spriteFeet'

/**
 * The stage as it stands as a small picture for a save, a data URL, its sprites placed around the
 * feet `knownFeet` tells, and the foes' cards standing as sprites while `foesInView`: a walk's or a street's view
 * shows. Null where it cannot be drawn.
 */
export type StagePictures = (stage: StageState, catalog: StageCatalog, knownFeet: SpriteFeet['known'], foesInView: boolean) => Promise<string | null>

/** Where an animated picture's frames are drawn: the browser's canvas in the applications. */
export interface PictureCanvasPort {
    /** Draws one frame of the picture over the canvas, clearing what was there. Nothing while there is no canvas. */
    drawFrame: (canvas: HTMLCanvasElement | null, animation: DecodedAnimation, frameIndex: number) => void
}

/**
 * What every picture of an application draws with: the pictures decoded so far, the canvas their
 * frames are drawn on, the timers that play them, where the sprites' feet are, and the pictures of the
 * stage kept with saves, and the canvases the dungeons' views are drawn on.
 */
export interface PictureSurroundings {
    pictures: AnimatedPictures
    canvas: PictureCanvasPort
    feet: SpriteFeet
    scheduler: Scheduler
    stagePictures: StagePictures
    viewCanvas: ViewCanvasPort
}

const PICTURE_SURROUNDINGS: InjectionKey<PictureSurroundings> = Symbol('picture surroundings')

/** Given once at the application's root, for every picture below. */
export function providePictureSurroundings(surroundings: PictureSurroundings) {
    provide(PICTURE_SURROUNDINGS, surroundings)
}

/** The surroundings the application's root provides, failing loudly when a picture is drawn outside it. */
export function usePictureSurroundings(): PictureSurroundings {
    return injectProvided(PICTURE_SURROUNDINGS, 'picture surroundings', 'a picture must be inside the application')
}
