import { describe, expect, it } from 'vitest'
import { EMPTY_STAGE, type CharacterOnStage, type StageCatalog, type StageState } from '@cyberdeck/core'
import { coverColour } from '../src/player/stageDrawing'
import { stagePictureLayout, stagePictureUrls, type ImageSize } from '../src/player/stagePictureLayout'

/** Every asset has a file, `<id>.png`, but `missing`; characters are drawn facing left. */
const catalog = {
    backgroundUrl: backgroundId => backgroundId === 'missing' ? null : `${backgroundId}.png`,
    expressionUrl: (_characterId, expressionId) => expressionId === 'missing' ? null : `${expressionId}.png`,
    illustrationUrl: illustrationId => illustrationId === 'missing' ? null : `${illustrationId}.png`,
    drawnFacing: () => 'left',
} as Partial<StageCatalog> as StageCatalog

function character(overrides: Partial<CharacterOnStage> = {}): CharacterOnStage {
    return {
        characterId: 'ada',
        expressionId: 'calm',
        x: 25,
        facing: 'left',
        depth: 'middle',
        entrance: { kind: 'instant', durationMs: 0, wait: false },
        moveDurationMs: 0,
        ...overrides,
    }
}

function layoutOf(stage: Partial<StageState>, sizes: Record<string, ImageSize>, feet: Record<string, number> = {}) {
    return stagePictureLayout({ ...EMPTY_STAGE, ...stage }, catalog, url => sizes[url] ?? null, url => feet[url])
}

const EMPTY_FILL = { kind: 'fill', colour: '#0b0d12' }

describe('the picture of the stage', () => {
    it('is the empty stage colour alone on an empty stage', () => {
        expect(layoutOf({}, {})).toEqual([EMPTY_FILL])
    })

    it('covers the stage with the background, cut to its shape', () => {
        expect(layoutOf({ backgroundId: 'street' }, { 'street.png': { width: 1000, height: 500 } })).toEqual([
            EMPTY_FILL,
            { kind: 'image', url: 'street.png', x: -120, y: 0, width: 2160, height: 1080, mirroredAround: null },
        ])
    })

    it('leaves out names without a file and images not loaded', () => {
        const steps = layoutOf(
            { backgroundId: 'missing', illustrationId: 'unloaded', characters: [character({ expressionId: 'missing' })] },
            {},
        )

        expect(steps).toEqual([EMPTY_FILL])
    })

    it('shrinks a large sprite to fit and stands it on the bottom edge', () => {
        const [, sprite] = layoutOf({ characters: [character()] }, { 'calm.png': { width: 1600, height: 960 } })

        expect(sprite).toEqual({ kind: 'image', url: 'calm.png', x: 80, y: 600, width: 800, height: 480, mirroredAround: null })
    })

    it('never grows a small sprite past its size', () => {
        const [, sprite] = layoutOf({ characters: [character()] }, { 'calm.png': { width: 400, height: 600 } })

        expect(sprite).toMatchObject({ width: 400, height: 600, x: 280, y: 480 })
    })

    it('grows a nearer sprite around its feet, which stand where they would at the middle depth', () => {
        const [, sprite] = layoutOf(
            { characters: [character({ depth: 'near' })] },
            { 'calm.png': { width: 400, height: 1920 } },
            { 'calm.png': 0.9 },
        )

        expect(sprite).toMatchObject({ kind: 'image', width: 250, height: 1200 })
        // At the middle depth the feet stand 96 pixels above the bottom edge: 960 tall, the lowest tenth empty.
        expect(sprite?.kind === 'image' ? sprite.y + sprite.height * 0.9 : null).toBeCloseTo(984)
    })

    it('mirrors a sprite around its centre when it faces away from how it is drawn', () => {
        const sizes = { 'calm.png': { width: 400, height: 600 } }
        const [, turned] = layoutOf({ characters: [character({ facing: 'right' })] }, sizes)
        const [, asDrawn] = layoutOf({ characters: [character({ facing: 'left' })] }, sizes)
        const [, inTheMiddle] = layoutOf({ characters: [character({ facing: null, x: 50 })] }, sizes)

        expect(turned).toMatchObject({ mirroredAround: 480 })
        expect(asDrawn).toMatchObject({ mirroredAround: null })
        expect(inTheMiddle).toMatchObject({ mirroredAround: null })
    })

    it('draws the farthest characters first and the nearest last', () => {
        const characters = [
            character({ characterId: 'ada', expressionId: 'near', depth: 'near' }),
            character({ characterId: 'bea', expressionId: 'far', depth: 'far' }),
            character({ characterId: 'cid', expressionId: 'middle', depth: 'middle' }),
        ]
        const size = { width: 100, height: 100 }
        const steps = layoutOf({ characters }, { 'near.png': size, 'far.png': size, 'middle.png': size })

        expect(steps.map(step => step.kind === 'image' ? step.url : step.colour)).toEqual(['#0b0d12', 'far.png', 'middle.png', 'near.png'])
    })

    it('draws the illustration over the characters, then the cover over all', () => {
        const size = { width: 1920, height: 1080 }
        const steps = layoutOf(
            { backgroundId: 'street', illustrationId: 'scene', cover: 'white', characters: [character()] },
            { 'street.png': size, 'calm.png': size, 'scene.png': size },
        )

        expect(steps.map(step => step.kind === 'image' ? step.url : step.colour))
            .toEqual(['#0b0d12', 'street.png', 'calm.png', 'scene.png', '#fff'])
    })

    it('loads the background, the sprites and the illustration that have a file', () => {
        const stage = { ...EMPTY_STAGE, backgroundId: 'street', illustrationId: 'missing', characters: [character(), character({ expressionId: 'missing' })] }

        expect(stagePictureUrls(stage, catalog)).toEqual(['street.png', 'calm.png'])
    })
})

describe('the cover colour', () => {
    it('is white when named, black otherwise', () => {
        expect(coverColour('white')).toBe('#fff')
        expect(coverColour('black')).toBe('#000')
        expect(coverColour(null)).toBe('#000')
    })
})
