import { describe, expect, it } from 'vitest'
import type { Depth, ResolvedAnimation } from '@cyberdeck/core'
import { DEPTHS } from '../src/player/stageDrawing'
import { entranceAnimation, exitAnimation } from '../src/player/stageEffects'
import { STAGE_WIDTH } from '../src/shared/textboxLayout'

function animation(kind: ResolvedAnimation['kind'], durationMs = 400): ResolvedAnimation {
    return { kind, durationMs, wait: false }
}

describe('a character\'s entrance and exit', () => {
    it('fades in, easing to the end', () => {
        expect(entranceAnimation(animation('fade'), 'middle')).toEqual({
            keyframes: [{ opacity: 0 }, { opacity: 1 }],
            options: { duration: 400, easing: 'ease-out', direction: 'normal' },
        })
    })

    it('slides from beyond the stage\'s side to the character\'s place', () => {
        const fromLeft = entranceAnimation(animation('slide-from-left'), 'middle')?.keyframes
        const fromRight = entranceAnimation(animation('slide-from-right'), 'middle')?.keyframes

        expect(fromLeft).toEqual([{ transform: 'translateX(calc(-1 * (1920px + 50%)))' }, { transform: 'none' }])
        expect(fromRight).toEqual([{ transform: 'translateX(calc(1920px + 50%))' }, { transform: 'none' }])
    })

    it('slides as far on the stage at every depth, the depth\'s scale undone, plus half the character\'s width', () => {
        const startOf = (depth: Depth) => entranceAnimation(animation('slide-from-right'), depth)?.keyframes[0]

        expect([startOf('near'), startOf('far')]).toEqual([
            { transform: 'translateX(calc(1536px + 50%))' },
            { transform: 'translateX(calc(2560px + 50%))' },
        ])
        // Drawn at its depth's scale, the slide goes the stage's width, enough from the opposite edge.
        const drawnSlides = (['near', 'middle', 'far'] as const).map(depth => {
            const pixels = /(\d+(?:\.\d+)?)px/u.exec(String(startOf(depth)?.transform))?.[1]

            return Number(pixels) * DEPTHS[depth].scale
        })

        expect(drawnSlides).toEqual([STAGE_WIDTH, STAGE_WIDTH, STAGE_WIDTH])
        expect(exitAnimation(animation('slide-to-left'), 'far')?.keyframes[0]).toEqual({ transform: 'translateX(calc(-1 * (2560px + 50%)))' })
    })

    it('leaves by playing the way in backwards, gathering speed', () => {
        expect(exitAnimation(animation('slide-to-left', 250), 'near')).toEqual({
            keyframes: entranceAnimation(animation('slide-from-left'), 'near')?.keyframes,
            options: { duration: 250, easing: 'ease-in', direction: 'reverse' },
        })
        expect(exitAnimation(animation('slide-to-right'), 'far')?.keyframes)
            .toEqual(entranceAnimation(animation('slide-from-right'), 'far')?.keyframes)
    })

    it('is nothing to play when instant, over no time, or not said', () => {
        expect([
            entranceAnimation(animation('instant'), 'middle'),
            entranceAnimation(animation('fade', 0), 'middle'),
            exitAnimation(animation('fade', 0), 'middle'),
            entranceAnimation(undefined, 'middle'),
            exitAnimation(undefined, 'middle'),
        ]).toEqual([null, null, null, null, null])
    })
})
