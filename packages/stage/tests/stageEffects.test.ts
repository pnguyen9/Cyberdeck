import { describe, expect, it } from 'vitest'
import type { ResolvedAnimation } from '@cyberdeck/core'
import { entranceAnimation, exitAnimation } from '../src/player/stageEffects'

function animation(kind: ResolvedAnimation['kind'], durationMs = 400): ResolvedAnimation {
    return { kind, durationMs, wait: false }
}

describe('a character\'s entrance and exit', () => {
    it('fades in, easing to the end', () => {
        expect(entranceAnimation(animation('fade'))).toEqual({
            keyframes: [{ opacity: 0 }, { opacity: 1 }],
            options: { duration: 400, easing: 'ease-out', direction: 'normal' },
        })
    })

    it('slides from beyond the stage\'s side to the character\'s place', () => {
        const fromLeft = entranceAnimation(animation('slide-from-left'))?.keyframes
        const fromRight = entranceAnimation(animation('slide-from-right'))?.keyframes

        expect(fromLeft).toEqual([{ transform: 'translateX(calc(-50% - 1920px))' }, { transform: 'translateX(-50%)' }])
        expect(fromRight).toEqual([{ transform: 'translateX(calc(-50% + 1920px))' }, { transform: 'translateX(-50%)' }])
    })

    it('leaves by playing the way in backwards, gathering speed', () => {
        expect(exitAnimation(animation('slide-to-left', 250))).toEqual({
            keyframes: entranceAnimation(animation('slide-from-left'))?.keyframes,
            options: { duration: 250, easing: 'ease-in', direction: 'reverse' },
        })
        expect(exitAnimation(animation('slide-to-right'))?.keyframes).toEqual(entranceAnimation(animation('slide-from-right'))?.keyframes)
    })

    it('is nothing to play when instant, over no time, or not said', () => {
        expect([
            entranceAnimation(animation('instant')),
            entranceAnimation(animation('fade', 0)),
            exitAnimation(animation('fade', 0)),
            entranceAnimation(undefined),
            exitAnimation(undefined),
        ]).toEqual([null, null, null, null, null])
    })
})
