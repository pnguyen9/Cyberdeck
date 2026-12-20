import { describe, expect, it } from 'vitest'
import { EMPTY_STAGE, type CharacterOnStage, type StageState } from '@cyberdeck/core'
import { foeSprites } from '../src/player/foeSprites'

const MOTHS: StageState['foes'] = [
    { characterId: 'moth', expressionId: 'idle', letter: 'A' },
    { characterId: 'moth', expressionId: 'attack', letter: 'B' },
    { characterId: 'rat', expressionId: 'idle' },
]

function onStage(characterId: string): CharacterOnStage {
    return {
        characterId,
        expressionId: 'idle',
        x: 50,
        facing: null,
        depth: 'middle',
        entrance: { kind: 'instant', durationMs: 0, wait: false },
        moveDurationMs: 0,
    }
}

describe('the foes standing in the view', () => {
    it('stand only while a walk\'s or a street\'s view shows', () => {
        expect(foeSprites({ ...EMPTY_STAGE, foes: MOTHS }, false)).toEqual([])
        expect(foeSprites(EMPTY_STAGE, true)).toEqual([])
    })

    it('stand alone at the middle, at the largest size a sprite is drawn', () => {
        const [rat] = foeSprites({ ...EMPTY_STAGE, foes: [{ characterId: 'rat', expressionId: 'idle' }] }, true)

        expect(rat).toEqual({ key: 'rat', card: { characterId: 'rat' }, expressionId: 'idle', x: 50, maximum: { width: 800, height: 960 } })
    })

    it('each card its own sprite, in the row\'s order, with the picture its card shows', () => {
        const sprites = foeSprites({ ...EMPTY_STAGE, foes: MOTHS }, true)

        expect(sprites.map(sprite => [sprite.key, sprite.expressionId, sprite.x])).toEqual([
            ['moth/A', 'idle', 25],
            ['moth/B', 'attack', 50],
            ['rat', 'idle', 75],
        ])
        expect(sprites[1]?.card).toEqual({ characterId: 'moth', letter: 'B' })
    })

    it('shrink together as more share the view, so that none overlaps another or passes the frame', () => {
        for (const count of [2, 3, 5]) {
            const foes = Array.from({ length: count }, (_unused, index) => ({ characterId: `foe${String(index)}`, expressionId: 'idle' }))
            const sprites = foeSprites({ ...EMPTY_STAGE, foes }, true)
            const edges = sprites.map(sprite => [sprite.x * 19.2 - sprite.maximum.width / 2, sprite.x * 19.2 + sprite.maximum.width / 2])

            expect(edges[0]?.[0]).toBeGreaterThanOrEqual(0)
            expect(edges.at(-1)?.[1]).toBeLessThanOrEqual(1920)
            edges.slice(1).forEach((edge, index) => expect(edge[0]).toBeGreaterThan(edges[index]?.[1] ?? Infinity))
            expect(sprites[0]?.maximum.height).toBeCloseTo((sprites[0]?.maximum.width ?? 0) * 960 / 800)
        }
    })

    it('leave out the cards of a character the story brought onto the stage', () => {
        const sprites = foeSprites({ ...EMPTY_STAGE, foes: MOTHS, characters: [onStage('moth')] }, true)

        expect(sprites.map(sprite => [sprite.key, sprite.x])).toEqual([['rat', 50]])
    })
})
