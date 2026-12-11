import { EFFECT_DEFAULTS, type Cue } from '@cyberdeck/core'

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
