/**
 * The stage's own movements as the page plays them: a shake of the scene or of one character, a flash
 * over the scene or over one character, and the characters entering and leaving.
 */

import { cardOf, EFFECT_DEFAULTS, type CardRef, type Cue, type Depth, type ResolvedAnimation } from '@cyberdeck/core'
import { STAGE_WIDTH } from '../shared/textboxLayout'
import { DEPTHS } from './stageDrawing'

/** The cues that move the stage itself: a shake of the scene, a flash over it. */
export type StageEffectCue = Extract<Cue, { type: 'shake' | 'flash' }>

/** An animation as the page plays it on an element. */
export interface StageAnimation {
    keyframes: Keyframe[]
    options: KeyframeAnimationOptions
}

/** With less motion, a flash is this bright at most, and fades over this long at least. */
const SOFT_FLASH = { opacity: 0.35, minimumMs: 600 }
const FLASH_COLORS = { white: '#fff', red: '#e11d48', black: '#000' } as const
const SHAKE_DISTANCES = { light: 12, strong: 32 } as const
const SHAKE_JOLTS = 8

/** The scene shaken, or one character: ever smaller jolts, side to side and a little up and down. None with less motion. */
export function shakeAnimation(cue: Extract<Cue, { type: 'shake' }>, lessMotion: boolean): StageAnimation | null {
    if (lessMotion) {
        return null
    }
    const distance = SHAKE_DISTANCES[cue.strength] * (cue.characterId === undefined ? 1 : AIMED_SHAKE_SCALE)
    const keyframes = Array.from({ length: SHAKE_JOLTS + 1 }, (_, index) => {
        const fading = 1 - index / SHAKE_JOLTS
        const side = index % 2 === 0 ? 1 : -1
        const sideways = String(side * distance * fading)
        const upward = String(-side * distance * 0.4 * fading)

        return { transform: index === SHAKE_JOLTS ? 'none' : `translate(${sideways}px, ${upward}px)` }
    })

    return { keyframes, options: { duration: cue.durationMs ?? EFFECT_DEFAULTS.shakeMs, easing: 'linear' } }
}

/** A flash of colour fading out over the stage, dimmer and slower with less motion. */
export function flashAnimation(cue: Extract<Cue, { type: 'flash' }>, lessMotion: boolean): StageAnimation {
    const durationMs = cue.durationMs ?? EFFECT_DEFAULTS.flashMs
    const background = FLASH_COLORS[cue.color]

    return {
        keyframes: [
            { opacity: lessMotion ? SOFT_FLASH.opacity : 1, background },
            { opacity: 0, background },
        ],
        options: { duration: lessMotion ? Math.max(durationMs, SOFT_FLASH.minimumMs) : durationMs, easing: 'ease-out' },
    }
}

/** The layers of the stage an effect moves: the scene shaken, the flash drawn over it. */
export type StageEffectLayer = 'scene' | 'flash'

/**
 * What an effect moves: a layer of the stage, or one character, on the stage and on its party or foe card; with a
 * letter, on that foe's card (`Rat A`), and on its character's picture on the stage.
 */
export type StageEffectTarget = { layer: StageEffectLayer } | CardRef

/** An effect as the stage plays it: what it moves and how. */
export interface StageEffect {
    target: StageEffectTarget
    animation: StageAnimation
}

/** A shake aimed at one character is smaller than the stage's: it moves one picture, not the whole scene. */
const AIMED_SHAKE_SCALE = 0.6

/** How far a flash aimed at a character turns its picture to the colour, from 0 to 1: less with less motion. */
const AIMED_FLASH_STRENGTH = { full: 1, soft: 0.4 } as const

/** A picture's filter turning it towards a colour, `strength` from 0 (none) to 1. */
function flashFilter(color: Extract<Cue, { type: 'flash' }>['color'], strength: number): string {
    switch (color) {
        case 'white':
            return `brightness(${String(1 + 2 * strength)}) saturate(${String(1 - 0.7 * strength)})`
        case 'red':
            return `sepia(${String(strength)}) saturate(${String(1 + 5 * strength)}) hue-rotate(${String(-50 * strength)}deg)`
        case 'black':
            return `brightness(${String(1 - strength)})`
    }
}

/** A character's picture flashing to a colour and back, shaped like the picture: dimmer and slower with less motion. */
export function aimedFlashAnimation(cue: Extract<Cue, { type: 'flash' }>, lessMotion: boolean): StageAnimation {
    const durationMs = cue.durationMs ?? EFFECT_DEFAULTS.flashMs
    const strength = lessMotion ? AIMED_FLASH_STRENGTH.soft : AIMED_FLASH_STRENGTH.full

    return {
        keyframes: [{ filter: flashFilter(cue.color, strength) }, { filter: flashFilter(cue.color, 0) }],
        options: { duration: lessMotion ? Math.max(durationMs, SOFT_FLASH.minimumMs) : durationMs, easing: 'ease-out' },
    }
}

/** What a shake or flash cue plays, and on what: a layer of the stage, or the character it is aimed at. Null for a shake with less motion. */
export function stageEffectOf(cue: StageEffectCue, lessMotion: boolean): StageEffect | null {
    if (cue.type === 'flash') {
        return cue.characterId === undefined
            ? { target: { layer: 'flash' }, animation: flashAnimation(cue, lessMotion) }
            : { target: cardOf({ ...cue, characterId: cue.characterId }), animation: aimedFlashAnimation(cue, lessMotion) }
    }
    const animation = shakeAnimation(cue, lessMotion)

    if (animation === null) {
        return null
    }
    return cue.characterId === undefined ? { target: { layer: 'scene' }, animation } : { target: cardOf({ ...cue, characterId: cue.characterId }), animation }
}

/** Where a slide starts on entrance and ends on exit: beyond the stage's left side, or its right. */
type SlideSide = 'left' | 'right'

/**
 * Beyond the stage's side, wherever the character stands and whatever its depth. A slide moves the
 * character's `transform` alone: its centring (`translate`) and its depth (`scale`) stay as they are,
 * and the depth scales the distance too. So the slide goes the stage's width, divided by that scale,
 * and half the character's own width, which its box gives as 50 %: drawn, its far side clears the
 * stage's edge even from the opposite edge.
 */
function offStage(side: SlideSide, depth: Depth): string {
    const distance = `${String(STAGE_WIDTH / DEPTHS[depth].scale)}px + 50%`

    return side === 'left' ? `translateX(calc(-1 * (${distance})))` : `translateX(calc(${distance}))`
}

const AT_PLACE = 'none'

/** Keyframes of an animation as it plays on entrance, for a character at `depth`. Exits play them backwards. */
function keyframesOf(animation: ResolvedAnimation, depth: Depth): Keyframe[] | null {
    switch (animation.kind) {
        case 'instant':
            return null
        case 'fade':
            return [{ opacity: 0 }, { opacity: 1 }]
        case 'slide-from-left':
        case 'slide-to-left':
            return [{ transform: offStage('left', depth) }, { transform: AT_PLACE }]
        case 'slide-from-right':
        case 'slide-to-right':
            return [{ transform: offStage('right', depth) }, { transform: AT_PLACE }]
    }
}

function characterAnimation(animation: ResolvedAnimation | undefined, depth: Depth, direction: 'normal' | 'reverse'): StageAnimation | null {
    const keyframes = animation === undefined ? null : keyframesOf(animation, depth)

    if (animation === undefined || keyframes === null || animation.durationMs === 0) {
        return null
    }
    return {
        keyframes,
        options: { duration: animation.durationMs, easing: direction === 'normal' ? 'ease-out' : 'ease-in', direction },
    }
}

/** A character coming onto the stage, easing to its place. Null when it appears at once. */
export function entranceAnimation(animation: ResolvedAnimation | undefined, depth: Depth): StageAnimation | null {
    return characterAnimation(animation, depth, 'normal')
}

/** A character leaving the stage: its way in played backwards, gathering speed. Null when it goes at once. */
export function exitAnimation(animation: ResolvedAnimation | undefined, depth: Depth): StageAnimation | null {
    return characterAnimation(animation, depth, 'reverse')
}
