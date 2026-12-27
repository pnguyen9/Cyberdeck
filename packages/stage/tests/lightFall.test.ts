import { describe, expect, it } from 'vitest'
import { floorShades, laneFalls, lightFall, sideFalloff, type FloorShade, type SquareFloor } from '../src/player/lightFall'
import { scaleAt } from '../src/player/wallSketch'

const goesOn = () => false
const endsAt = (last: number) => (square: number) => square === last

/** The light left on the floor at a place, in lanes from the middle, at the far edge of the square before `depth`. */
function lightAt(shades: readonly FloorShade[], lane: number, depth: number): number {
    const shade = shades.findLast(({ between }) => between === undefined || (between.left <= lane && lane < between.right))
    const light = shade?.falloff.stops.filter(({ at }) => at === scaleAt(depth)).at(-1)?.light

    return light === undefined ? NaN : Math.round(light * 1000) / 1000
}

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
        const shades = floorShades(falls)

        expect(lightAt(shades, 0, 2)).toBe(1)
        expect([-0.51, 0.51].map(lane => lightAt(shades, lane, 2))).toEqual([0, 0])
    })

    it('passes little by little from a lane going on to the lit floor before the walls beside it, within their own lanes', () => {
        const crossing = (square: number, lane: number): SquareFloor =>
            lane === 0 ? 'goesOn' : Math.abs(lane) === 1 && square === 0 ? 'endsAtWall' : 'hidden'
        const shades = floorShades(laneFalls(1, 0.5, crossing))
        // Places inside the strips, none on an edge between two.
        const places = Array.from({ length: 50 }, (_, step) => (step + 0.3) / 50)
        const lights = places.map(place => lightAt(shades, place, 1))

        expect(lights[0]).toBe(0.5)
        expect(lightAt(shades, 0.49, 1)).toBe(0.5)
        expect(lightAt(shades, 0.95, 1)).toBe(1)
        expect(Math.max(...lights.slice(1).map((light, step) => light - (lights[step] ?? NaN)))).toBeLessThan(0.07)
        expect(places.map(place => lightAt(shades, -place, 1))).toEqual(lights)
    })

    it('keeps the floor lit up to the walls hiding the lanes beside it', () => {
        // A room three lanes wide ending two squares on, a passage going on straight ahead.
        const room = (_: number, lane: number): SquareFloor => lane === 0 ? 'goesOn' : Math.abs(lane) === 1 ? 'endsAtWall' : 'hidden'
        const beside = floorShades(laneFalls(2, 0, room))

        expect([1, 1.2, 1.49].map(lane => lightAt(beside, lane, 2))).toEqual([1, 1, 1])
        // A wall right ahead, the lanes beside it open one square farther.
        const behindWall = (square: number, lane: number): SquareFloor =>
            lane === 0 ? (square === 0 ? 'endsAtWall' : 'hidden') : Math.abs(lane) === 1 ? (square === 0 ? 'goesOn' : 'endsAtWall') : 'hidden'
        const besideWall = floorShades(laneFalls(2, 0, behindWall))

        expect([0.51, 0.7, 1].map(lane => lightAt(besideWall, lane, 2))).toEqual([1, 1, 1])
    })

    it('blackens the whole view past the light in one shade, the lanes’ own meeting too closely there', () => {
        const [pastLight] = floorShades(laneFalls(1, 0, (_, lane) => lane === 0 ? 'endsAtWall' : 'goesOn'))

        expect(pastLight).not.toHaveProperty('between')
        expect(pastLight?.falloff.stops).toEqual([{ at: 0, light: 0 }, { at: scaleAt(2), light: 0 }, { at: scaleAt(2), light: 1 }, { at: 1, light: 1 }])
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
