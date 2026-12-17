/**
 * The stage's own movements as the page plays them: a shake of the scene, a flash over it, and the
 * characters entering and leaving.
 */

import { EFFECT_DEFAULTS, type Cue, type ResolvedAnimation } from '@cyberdeck/core'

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

/** The scene shaken: ever smaller jolts, side to side and a little up and down. None with less motion. */
export function shakeAnimation(cue: Extract<Cue, { type: 'shake' }>, lessMotion: boolean): StageAnimation | null {
    if (lessMotion) {
        return null
    }
    const distance = SHAKE_DISTANCES[cue.strength]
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

/** An effect as the stage plays it: the layer it moves and how. */
export interface StageEffect {
    layer: StageEffectLayer
    animation: StageAnimation
}

/** What a shake or flash cue plays, and on which layer. Null for a shake with less motion. */
export function stageEffectOf(cue: StageEffectCue, lessMotion: boolean): StageEffect | null {
    if (cue.type === 'flash') {
        return { layer: 'flash', animation: flashAnimation(cue, lessMotion) }
    }
    const animation = shakeAnimation(cue, lessMotion)

    return animation === null ? null : { layer: 'scene', animation }
}

/**
 * Far enough for a character to start or end outside the stage, wherever it stands. A slide moves the
 * character's `transform` alone: its centring (`translate`) and its depth (`scale`) stay as they are.
 */
const SLIDE_DISTANCE = '1920px'
const AT_PLACE = 'none'
const FROM_LEFT = `translateX(-${SLIDE_DISTANCE})`
const FROM_RIGHT = `translateX(${SLIDE_DISTANCE})`

/** Keyframes of an animation as it plays on entrance. Exits play them backwards. */
function keyframesOf(animation: ResolvedAnimation): Keyframe[] | null {
    switch (animation.kind) {
        case 'instant':
            return null
        case 'fade':
            return [{ opacity: 0 }, { opacity: 1 }]
        case 'slide-from-left':
        case 'slide-to-left':
            return [{ transform: FROM_LEFT }, { transform: AT_PLACE }]
        case 'slide-from-right':
        case 'slide-to-right':
            return [{ transform: FROM_RIGHT }, { transform: AT_PLACE }]
    }
}

function characterAnimation(animation: ResolvedAnimation | undefined, direction: 'normal' | 'reverse'): StageAnimation | null {
    const keyframes = animation === undefined ? null : keyframesOf(animation)

    if (animation === undefined || keyframes === null || animation.durationMs === 0) {
        return null
    }
    return {
        keyframes,
        options: { duration: animation.durationMs, easing: direction === 'normal' ? 'ease-out' : 'ease-in', direction },
    }
}

/** A character coming onto the stage, easing to its place. Null when it appears at once. */
export function entranceAnimation(animation: ResolvedAnimation | undefined): StageAnimation | null {
    return characterAnimation(animation, 'normal')
}

/** A character leaving the stage: its way in played backwards, gathering speed. Null when it goes at once. */
export function exitAnimation(animation: ResolvedAnimation | undefined): StageAnimation | null {
    return characterAnimation(animation, 'reverse')
}
