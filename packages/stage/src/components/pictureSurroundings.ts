import { inject, provide, type InjectionKey } from 'vue'
import type { Scheduler } from '../playback/timers'
import type { AnimatedPictures } from './animatedPictures'

/** What every picture of an application draws with: the pictures decoded so far, and the timers that play their frames. */
export interface PictureSurroundings {
  pictures: AnimatedPictures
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
