import type { StageCatalog, StageState } from '@cyberdeck/core'
import { inject, provide, type InjectionKey } from 'vue'
import type { Scheduler } from '../playback/timers'
import type { AnimatedPictures, DecodedAnimation } from './animatedPictures'
import type { SpriteFeet } from './spriteFeet'

/**
 * The stage as it stands as a small picture for a save, a data URL, its sprites placed around the
 * feet `knownFeet` tells. Null where it cannot be drawn.
 */
export type StagePictures = (stage: StageState, catalog: StageCatalog, knownFeet: SpriteFeet['known']) => Promise<string | null>

/** Where an animated picture's frames are drawn: the browser's canvas in the applications. */
export interface PictureCanvasPort {
    /** Draws one frame of the picture over the canvas, clearing what was there. Nothing while there is no canvas. */
    drawFrame: (canvas: HTMLCanvasElement | null, animation: DecodedAnimation, frameIndex: number) => void
}

/**
 * What every picture of an application draws with: the pictures decoded so far, the canvas their
 * frames are drawn on, the timers that play them, where the sprites' feet are, and the pictures of the
 * stage kept with saves.
 */
export interface PictureSurroundings {
    pictures: AnimatedPictures
    canvas: PictureCanvasPort
    feet: SpriteFeet
    scheduler: Scheduler
    stagePictures: StagePictures
}

const PICTURE_SURROUNDINGS: InjectionKey<PictureSurroundings> = Symbol('picture surroundings')

/** Given once at the application's root, for every picture below. */
export function providePictureSurroundings(surroundings: PictureSurroundings) {
    provide(PICTURE_SURROUNDINGS, surroundings)
}

/** The surroundings the application's root provides, failing loudly when a picture is drawn outside it. */
export function usePictureSurroundings(): PictureSurroundings {
    const surroundings = inject(PICTURE_SURROUNDINGS)

    if (surroundings === undefined) {
        throw new Error('No picture surroundings provided: a picture must be inside the application')
    }
    return surroundings
}
