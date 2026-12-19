/**
 * What the stage and the picture of it kept with a save draw alike: the colour of an empty stage,
 * the sprites' sizes, framing and mirroring, each depth's size, place among the characters and
 * dimming, the point a sprite grows and shrinks around, the tints and the cover's colour.
 */

import { effectiveFacing, type CharacterOnStage, type Depth, type StageCatalog, type TintName } from '@cyberdeck/core'

/** The stage behind everything, before a background is shown. */
export const EMPTY_STAGE_COLOUR = '#0b0d12'

/** A full-body sprite is drawn at its file's size, shrunk to fit within these. */
export const SPRITE_MAXIMUM = { width: 800, height: 960 } as const

/**
 * An upper-body sprite is drawn this tall, its file's size aside, and this far past the bottom of
 * the stage: the head near the top, the rest hidden below, as the text box would.
 */
export const UPPER_BODY = { height: 1300, below: 280 } as const

/** Whether the character's sprites are drawn in upper body, as its framing says. */
export function isUpperBody(catalog: Pick<StageCatalog, 'framing'>, characterId: string): boolean {
    return catalog.framing(characterId) === 'upperBody'
}

/**
 * Whether the character's sprite is drawn mirrored: it faces the other way from the way its pictures
 * are drawn. Pictures without a drawn facing, and a character facing neither way, are drawn as they are.
 */
export function isDrawnMirrored(onStage: CharacterOnStage, catalog: Pick<StageCatalog, 'drawnFacing'>): boolean {
    const facing = effectiveFacing(onStage)
    const drawnFacing = catalog.drawnFacing(onStage.characterId)

    return drawnFacing !== null && facing !== null && facing !== drawnFacing
}

/** Where an upper-body sprite's face is, from the top of its picture, as a share of its height. */
const UPPER_BODY_FACE = 0.15

interface DepthDrawing {
    /** How much larger or smaller than at the middle depth. */
    scale: number
    /** Higher is drawn in front. */
    order: number
    filter: string
}

/** Nearer is larger and in front, farther smaller, behind and a little dimmer. */
export const DEPTHS: Readonly<Record<Depth, DepthDrawing>> = {
    near: { scale: 1.25, order: 3, filter: 'none' },
    middle: { scale: 1, order: 2, filter: 'none' },
    far: { scale: 0.75, order: 1, filter: 'brightness(0.85)' },
}

/**
 * The height a sprite grows and shrinks around, from the top of its picture, as a share of its
 * height. Full body, its feet: nearer or farther, it stands on the same line. In upper body, `near`
 * zooms around the face, and other depths around the stage's bottom edge, so that nothing floats.
 */
export function growthHeight(isInUpperBody: boolean, depth: Depth, feet: number): number {
    if (!isInUpperBody) {
        return feet
    }
    return depth === 'near' ? UPPER_BODY_FACE : (UPPER_BODY.height - UPPER_BODY.below) / UPPER_BODY.height
}

/**
 * The point a sprite grows and shrinks around, in its own box: its middle, at the height given as a share, moved down
 * `shift` pixels (up when negative) for a picture drawn inside its box.
 */
export function growthOrigin(height: number, shift = 0): string {
    const share = `${String(Number((height * 100).toFixed(2)))}%`

    if (shift === 0) {
        return `50% ${share}`
    }

    return `50% calc(${share} ${shift < 0 ? '-' : '+'} ${String(Math.abs(shift))}px)`
}

/** How each tint colours the background and the characters, until changed. */
const TINT_FILTERS: Readonly<Record<TintName, string>> = {
    sepia: 'sepia(0.85) contrast(1.05) brightness(0.95)',
    night: 'brightness(0.5) saturate(0.6) sepia(0.3) hue-rotate(180deg)',
    grey: 'grayscale(1)',
}

/** The filter a tint lays over the background and the characters: `none` without a tint. */
export function tintFilter(tint: TintName | null): string {
    return tint === null ? 'none' : TINT_FILTERS[tint]
}

/** The colour a fade covers the screen with: white when named, black for any other name or none. */
export function coverColour(colour: string | null): string {
    return colour === 'white' ? '#fff' : '#000'
}
