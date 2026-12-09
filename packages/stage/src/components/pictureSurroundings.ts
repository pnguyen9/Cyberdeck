import { inject, provide, type InjectionKey } from 'vue'
import type { Scheduler } from '../playback/timers'
import type { AnimatedPictures } from './animatedPictures'
import type { SpriteFeet } from './spriteFeet'

/**
 * What every picture of an application draws with: the pictures decoded so far, the timers that play
 * their frames, and where the sprites' feet are.
 */
export interface PictureSurroundings {
  pictures: AnimatedPictures
  feet: SpriteFeet
  scheduler: Scheduler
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
