import type { PictureSurroundings } from '../src/player/pictureSurroundings'
import type { PlayerSurroundings } from '../src/player/playerSurroundings'
import type { FakeTimers } from './fakeTimers'
import { WHOLE_PICTURE } from '../src/player/spriteFeet'

/**
 * Surroundings with nothing of the browser: the fake timers, a fixed date, silent audio, no files, no
 * styles, one seed, a page and elements never touched, and a map never drawn.
 */
export function fakePlayerSurroundings(timers: Pick<FakeTimers, 'scheduler' | 'clock'>): PlayerSurroundings {
    return {
        scheduler: timers.scheduler,
        clock: timers.clock,
        now: () => new Date('2026-12-09T10:00:00Z'),
        audio: { play: () => ({ pause: () => {} }), playMade: () => {}, canSpeak: () => false, speak: () => {}, stopSpeaking: () => {} },
        saveFiles: { urlOf: () => 'file:1', free: () => {} },
        authorStyles: () => ({ setCss: () => {}, loadFonts: () => Promise.resolve(), remove: () => {} }),
        newSeed: () => 0,
        page: { listenToInputs: () => () => {}, onHidden: () => () => {}, takeNextInput: () => () => {}, isOnControl: () => false },
        elements: { animate: () => Promise.resolve(), playVideo: () => Promise.resolve(), playMusic: () => {} },
        mapScreen: () => ({ scroll: () => null, scrollTo: () => {}, focusCard: () => {}, revealCard: () => {}, isFocusFree: () => true }),
    }
}

/** Pictures never decoded, feet at the bottom edge, no picture of the stage for the saves, and dungeons' views never drawn. */
export function fakePictureSurroundings(): Pick<PictureSurroundings, 'pictures' | 'feet' | 'stagePictures' | 'viewCanvas'> {
    return {
        pictures: {
            decodedAnimation: () => Promise.resolve(null),
            releaseAnimation: () => {},
            readyPicture: () => undefined,
            preparePicture: () => Promise.resolve(),
            readiedPicture: () => Promise.resolve(null),
        },
        feet: { known: () => undefined, measure: () => Promise.resolve(1), knownBox: () => undefined, measureBox: () => Promise.resolve(WHOLE_PICTURE) },
        stagePictures: () => Promise.resolve(null),
        viewCanvas: {
            load: () => Promise.resolve(),
            isLoaded: () => true,
            moves: () => false,
            ready: () => true,
            show: () => {},
            letGoOfOthers: () => {},
            letGo: () => {},
            pixelRatio: () => 1,
        },
    }
}
