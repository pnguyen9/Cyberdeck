import { describe, expect, it } from 'vitest'
import { floorStrips } from '../src/player/floorPicture'

const required = <Value>(value: Value | undefined): Value => {
    if (value === undefined) {
        throw new Error('Missing value')
    }
    return value
}

describe('a picture laid on a square’s floor', () => {
    it('shows the whole picture, its top at the square’s far edge, each strip meeting the next', () => {
        const strips = floorStrips({ depth: 1, lane: 0, quarterTurns: 0 }, 1)

        expect(required(strips[0]).from).toBeCloseTo(0, 1)
        expect(required(strips.at(-1)).to).toBeCloseTo(1, 1)

        for (const [stripIndex, strip] of strips.slice(1).entries()) {
            const before = required(strips[stripIndex])

            expect(strip.top).toBe(before.top + before.height)
            expect(strip.from).toBe(before.to)
            expect(strip.width).toBeGreaterThan(before.width)
        }
    })

    it('fills the party’s own square down to the bottom of the view, as wide as the lane there', () => {
        const last = required(floorStrips({ depth: 0, lane: 0, quarterTurns: 0 }, 1).at(-1))

        expect(last.top + last.height).toBe(900)
        expect(last.width).toBeCloseTo(1600, -1)
    })

    it('lies beside the party’s lane in the lanes on either side, and starts on whole rows of a smaller view', () => {
        const [left, middle, right] = [-1, 0, 1].map(lane => required(floorStrips({ depth: 1, lane, quarterTurns: 0 }, 2.25)[0]))

        expect(required(left).left + required(left).width).toBeCloseTo(required(middle).left)
        expect(required(middle).left + required(middle).width).toBeCloseTo(required(right).left)
        expect(required(middle).top / 2.25).toBeCloseTo(Math.round(required(middle).top / 2.25))
    })
})
