/**
 * What the stage and the picture of it kept with a save draw alike: the colour of an empty stage,
 * the sprites' largest size, each depth's size and place among the characters, and the cover's colour.
 */

import type { CharacterOnStage } from '@cyberdeck/core'

/** The stage behind everything, before a background is shown. */
export const EMPTY_STAGE_COLOUR = '#0b0d12'

/** A full-body sprite is drawn at its file's size, shrunk to fit within these. */
export const SPRITE_MAXIMUM = { width: 800, height: 960 } as const

interface DepthDrawing {
    /** How much larger or smaller than at the middle depth. */
    scale: number
    /** Higher is drawn in front. */
    order: number
    filter: string
}

/** Nearer is larger and in front, farther smaller, behind and a little dimmer. */
export const DEPTHS: Readonly<Record<CharacterOnStage['depth'], DepthDrawing>> = {
    near: { scale: 1.25, order: 3, filter: 'none' },
    middle: { scale: 1, order: 2, filter: 'none' },
    far: { scale: 0.75, order: 1, filter: 'brightness(0.85)' },
}

/** The colour a fade covers the screen with: white when named, black for any other name or none. */
export function coverColour(colour: string | null): string {
    return colour === 'white' ? '#fff' : '#000'
}
