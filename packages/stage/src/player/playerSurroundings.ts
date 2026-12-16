import { inject, provide, type InjectionKey } from 'vue'
import type { SeedSource } from '@cyberdeck/core'
import type { MapScreenElements, MapScreenPort } from '../map/useMapView'
import type { Clock, Scheduler } from '../playback/timers'
import type { AudioPort } from './audioPort'
import type { AuthorStylesPort } from './authorStyles'
import type { PlayerElementsPort } from './playerElements'
import type { PlayerPagePort } from './playerPage'
import type { SaveFiles } from './useSaves'

/**
 * What a game is played with: the timers and clocks of the player and its map, the date its saves
 * are dated with, the sounds and voices, the save files offered for download, the game's own
 * stylesheet and fonts, the seeds its numbers are drawn from, the page's inputs and hiding, the
 * stage's effects and videos played on the player's elements, and the map's screen over its elements.
 */
export interface PlayerSurroundings {
    scheduler: Scheduler
    /** The page's own clock, for how long something lasted. */
    clock: Clock
    /** The system's date and time, for what is dated. */
    now: () => Date
    audio: AudioPort
    saveFiles: SaveFiles
    authorStyles: AuthorStylesPort
    /** The seed of a new game's draws, and of a save resumed without one. */
    newSeed: SeedSource
    page: PlayerPagePort
    elements: PlayerElementsPort
    mapScreen: (elements: MapScreenElements) => MapScreenPort
}

const PLAYER_SURROUNDINGS: InjectionKey<PlayerSurroundings> = Symbol('player surroundings')

/** Given once at the application's root, for the player, the map and the save files below. */
export function providePlayerSurroundings(surroundings: PlayerSurroundings) {
    provide(PLAYER_SURROUNDINGS, surroundings)
}

/** The surroundings the application's root provides, failing loudly when a game is played outside it. */
export function usePlayerSurroundings(): PlayerSurroundings {
    const surroundings = inject(PLAYER_SURROUNDINGS)

    if (surroundings === undefined) {
        throw new Error('No player surroundings provided: a game must be inside the application')
    }
    return surroundings
}
