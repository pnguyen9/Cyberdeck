import { describe, expect, it } from 'vitest'
import { floorShades, laneFalls, lightFall, sideFalloff, type SquareFloor } from '../src/player/lightFall'
import { scaleAt } from '../src/player/wallSketch'

const goesOn = () => false
const endsAt = (last: number) => (square: number) => square === last

describe('the light falling off', () => {
    it('goes from lit to black over the last square in sight and the dim one after it', () => {
        expect(lightFall(2, 0.4, goesOn)).toEqual([{ square: 1, near: 1, far: 0.4 }, { square: 2, near: 0.4, far: 0 }])
    })

    it('stays level towards a wall across the lane, which stands lit at the end of a lit floor', () => {
        expect(lightFall(2, 0.4, endsAt(1))[0]).toEqual({ square: 1, near: 1, far: 1 })
        expect(lightFall(2, 0.4, endsAt(2))).toEqual([{ square: 1, near: 1, far: 0.4 }, { square: 2, near: 0.4, far: 0.4 }])
    })

    it('changes nothing as a whole square is lost, the light past it as good as whole, down to the party’s own', () => {
        expect(lightFall(1, 1, goesOn)[1]).toEqual(lightFall(2, 0, goesOn)[0])
        expect(lightFall(0, 1, goesOn)[0]).toEqual(lightFall(1, 0, goesOn)[0])
        // With no light at all, the dark around the party is all there is.
        expect(lightFall(0, 0, goesOn)).toEqual([{ square: 0, near: 1, far: 1 }])
    })

    it('shades the floor from its horizon, black, to the party, and the walls of the lanes beside three times as wide', () => {
        const { stops } = floorShades(laneFalls(1, 0.4, () => 'goesOn'))[0]?.falloff ?? { stops: [] }

        expect(stops[0]).toEqual({ at: 0, light: 0 })
        expect(stops.find(stop => stop.light > 0)?.at).toBeGreaterThan(scaleAt(2))
        expect(stops.at(-1)).toEqual({ at: 1, light: 1 })
        expect(stops.map(stop => stop.at)).toEqual(stops.map(stop => stop.at).sort((first, second) => first - second))
        const fall = { square: 1, near: 1, far: 0 }

        expect([1, -2].map(lane => sideFalloff(fall, lane).reach)).toEqual([800, 2400])
    })

    it('stays level only in the lane a wall stands across, the open lanes beside it falling to black', () => {
        const towardsPillar = (square: number): SquareFloor => square === 1 ? 'endsAtWall' : 'hidden'
        const falls = laneFalls(2, 0, (square, lane) => lane === 0 ? towardsPillar(square) : 'goesOn')

        expect(falls.map(({ fall }) => fall[0]?.far)).toEqual([0, 0, 1, 0, 0])
        const [pastLight, ...lanes] = floorShades(falls)

        expect(pastLight?.falloff.stops.map(({ light }) => light)).toEqual([0, 0, 1, 1])
        expect(lanes.map(({ between }) => between)).toEqual([{ left: -20, right: -0.5 }, { left: -0.5, right: 0.5 }, { left: 0.5, right: 20 }])
    })

    it('shades a corridor all at once, its walls hiding the lanes beside, whether it goes on or ends', () => {
        const corridor = (own: SquareFloor) => (_: number, lane: number): SquareFloor => lane === 0 ? own : 'hidden'

        for (const own of ['goesOn', 'endsAtWall', 'hidden'] as const) {
            const shades = floorShades(laneFalls(2, 0.4, corridor(own)))

            expect(shades).toHaveLength(1)
            expect(shades[0]).not.toHaveProperty('between')
        }
    })
})
