import { describe, expect, it } from 'vitest'
import { floorFalloff, lightFall, sideFalloff } from '../src/player/lightFall'
import { scaleAt } from '../src/player/wallSketch'

describe('the light falling off', () => {
    it('goes from lit to black over the last square in sight and the dim one after it', () => {
        expect(lightFall(2, 0.4, null)).toEqual([{ square: 1, near: 1, far: 0.4 }, { square: 2, near: 0.4, far: 0 }])
    })

    it('stays level towards a wall across the lane, which stands lit at the end of a lit floor', () => {
        expect(lightFall(2, 0.4, 2)[0]).toEqual({ square: 1, near: 1, far: 1 })
        expect(lightFall(2, 0.4, 3)).toEqual([{ square: 1, near: 1, far: 0.4 }, { square: 2, near: 0.4, far: 0.4 }])
    })

    it('changes nothing as a whole square is lost, the light past it as good as whole, down to the party’s own', () => {
        expect(lightFall(1, 1, null)[1]).toEqual(lightFall(2, 0, null)[0])
        expect(lightFall(0, 1, null)[0]).toEqual(lightFall(1, 0, null)[0])
        // With no light at all, the dark around the party is all there is.
        expect(lightFall(0, 0, null)).toEqual([{ square: 0, near: 1, far: 1 }])
    })

    it('shades the floor from its horizon, black, to the party, and the walls of the lanes beside three times as wide', () => {
        const { stops } = floorFalloff(lightFall(1, 0.4, null))

        expect(stops[0]).toEqual({ at: 0, light: 0 })
        expect(stops.find(stop => stop.light > 0)?.at).toBeGreaterThan(scaleAt(2))
        expect(stops.at(-1)).toEqual({ at: 1, light: 1 })
        expect(stops.map(stop => stop.at)).toEqual(stops.map(stop => stop.at).sort((first, second) => first - second))
        const fall = { square: 1, near: 1, far: 0 }

        expect([1, -2].map(lane => sideFalloff(fall, lane).reach)).toEqual([800, 2400])
    })
})
