import { describe, expect, it } from 'vitest'
import { EMPTY_STAGE, type CharacterOnStage, type StageCatalog, type StageState } from '@cyberdeck/core'
import { coverColour, growthHeight, growthOrigin, isDrawnMirrored, isUpperBody, tintFilter } from '../src/player/stageDrawing'
import { coverStyle, musicHeardOf, musicUrlOf } from '../src/player/stageLayers'
import { stagePictureLayout, stagePictureUrls, type ImageSize } from '../src/player/stagePictureLayout'

/**
 * Every asset has a file, `<id>.png`, but `missing`; characters are drawn facing left, `una` in upper body; the foe
 * `queen` is drawn twice as large.
 */
const catalog = {
    backgroundUrl: backgroundId => backgroundId === 'missing' ? null : `${backgroundId}.png`,
    expressionUrl: (_characterId, expressionId) => expressionId === 'missing' ? null : `${expressionId}.png`,
    illustrationUrl: illustrationId => illustrationId === 'missing' ? null : `${illustrationId}.png`,
    drawnFacing: () => 'left',
    framing: characterId => characterId === 'una' ? 'upperBody' : 'fullBody',
    foeSize: characterId => characterId === 'queen' ? 2 : 1,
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

const EMPTY_FILL = { kind: 'fill', colour: '#0b0d12', filter: 'none' }

describe('the picture of the stage', () => {
    it('is the empty stage colour alone on an empty stage', () => {
        expect(layoutOf({}, {})).toEqual([EMPTY_FILL])
    })

    it('covers the stage with the background, cut to its shape', () => {
        expect(layoutOf({ backgroundId: 'street' }, { 'street.png': { width: 1000, height: 500 } })).toEqual([
            EMPTY_FILL,
            { kind: 'image', url: 'street.png', x: -120, y: 0, width: 2160, height: 1080, mirroredAround: null, filter: 'none' },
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

        expect(sprite).toEqual({ kind: 'image', url: 'calm.png', x: 80, y: 600, width: 800, height: 480, mirroredAround: null, filter: 'none' })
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

    it('centres a nearer or farther sprite on its place, as the stage does', () => {
        const sizes = { 'calm.png': { width: 400, height: 600 } }
        const [, near] = layoutOf({ characters: [character({ depth: 'near', facing: 'right' })] }, sizes)
        const [, far] = layoutOf({ characters: [character({ depth: 'far' })] }, sizes)

        // Its middle at 480, a quarter of the stage's 1920 pixels, whatever its width at its depth.
        expect(near).toMatchObject({ x: 230, width: 500, mirroredAround: 480 })
        expect(far).toMatchObject({ x: 330, width: 300 })
    })

    it('dims a far sprite as the stage does', () => {
        const sizes = { 'calm.png': { width: 400, height: 600 } }
        const [, far] = layoutOf({ characters: [character({ depth: 'far' })] }, sizes)
        const [, near] = layoutOf({ characters: [character({ depth: 'near' })] }, sizes)

        expect(far).toMatchObject({ filter: 'brightness(0.85)' })
        expect(near).toMatchObject({ filter: 'none' })
    })

    it('draws an upper-body sprite at its set height, past the bottom edge, its width following', () => {
        const [, sprite] = layoutOf({ characters: [character({ characterId: 'una' })] }, { 'calm.png': { width: 500, height: 1000 } })

        expect(sprite).toEqual({ kind: 'image', url: 'calm.png', x: 155, y: 60, width: 650, height: 1300, mirroredAround: null, filter: 'none' })
    })

    it('zooms an upper-body sprite on its face when near, and shrinks it from the bottom edge when far', () => {
        const sizes = { 'calm.png': { width: 500, height: 1000 } }
        const [, near] = layoutOf({ characters: [character({ characterId: 'una', depth: 'near' })] }, sizes)
        const [, far] = layoutOf({ characters: [character({ characterId: 'una', depth: 'far' })] }, sizes)
        const heightAt = (step: typeof near, share: number) => step?.kind === 'image' ? step.y + step.height * share : null

        expect(near).toMatchObject({ width: 812.5, height: 1625 })
        // The face, 15% down the picture, stays 255 pixels from the top, where the middle depth draws it.
        expect(heightAt(near, 0.15)).toBeCloseTo(255)
        // The stage's bottom edge, 1020 of the picture's 1300 pixels down, stays the bottom edge.
        expect(heightAt(far, 1020 / 1300)).toBeCloseTo(1080)
        expect(far).toMatchObject({ height: 975, filter: 'brightness(0.85)' })
    })

    it('tints the empty stage, the background and the characters, but not the illustration or the cover', () => {
        const size = { width: 1920, height: 1080 }
        const steps = layoutOf(
            { backgroundId: 'street', illustrationId: 'scene', cover: 'black', tint: 'night', characters: [character({ depth: 'far' })] },
            { 'street.png': size, 'calm.png': size, 'scene.png': size },
        )
        const night = tintFilter('night')

        expect(steps.map(step => step.filter)).toEqual([night, night, `brightness(0.85) ${night}`, 'none', 'none'])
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

describe('the stage\'s drawing', () => {
    it('grows a sprite around its feet in full body, its face or the bottom edge in upper body', () => {
        expect(growthHeight(false, 'near', 0.9)).toBe(0.9)
        expect(growthHeight(true, 'near', 0.9)).toBe(0.15)
        expect(growthHeight(true, 'far', 0.9)).toBeCloseTo(1020 / 1300)
        expect(growthOrigin(1)).toBe('50% 100%')
        expect(growthOrigin(470 / 810)).toBe('50% 58.02%')
    })

    it('draws a character in upper body as its framing says', () => {
        expect(isUpperBody(catalog, 'una')).toBe(true)
        expect(isUpperBody(catalog, 'ada')).toBe(false)
    })

    it('mirrors a sprite facing the other way from its pictures, as it stands or as its place turns it', () => {
        expect(isDrawnMirrored(character({ facing: 'left' }), catalog)).toBe(false)
        expect(isDrawnMirrored(character({ facing: 'right' }), catalog)).toBe(true)
        expect(isDrawnMirrored(character({ facing: null, x: 25 }), catalog)).toBe(true)
        expect(isDrawnMirrored(character({ facing: null, x: 75 }), catalog)).toBe(false)
    })

    it('draws as they are a character facing neither way, and pictures drawn facing neither way', () => {
        expect(isDrawnMirrored(character({ facing: null, x: 50 }), catalog)).toBe(false)
        expect(isDrawnMirrored(character({ facing: 'right' }), { drawnFacing: () => null })).toBe(false)
    })

    it('tints with each tint\'s filter, none without one', () => {
        expect(tintFilter(null)).toBe('none')
        expect(tintFilter('grey')).toBe('grayscale(1)')
    })
})

describe('the foes standing in a walk\'s view, in the picture of the stage', () => {
    const foes: StageState['foes'] = [
        { characterId: 'moth', expressionId: 'idle', letter: 'A' },
        { characterId: 'moth', expressionId: 'attack', letter: 'B' },
    ]
    const sizes: Record<string, ImageSize> = {
        'idle.png': { width: 800, height: 960 },
        'attack.png': { width: 400, height: 480 },
        'calm.png': { width: 10, height: 10 },
    }

    it('stand grown by their size from their feet, a large foe alone no taller than any foe stands', () => {
        const stage = { ...EMPTY_STAGE, foes: [{ characterId: 'queen', expressionId: 'attack' }] }
        const steps = stagePictureLayout(stage, catalog, url => sizes[url] ?? null, () => undefined, true)

        const step = steps.at(-1)

        expect(step?.kind === 'image' ? [step.url, Math.round(step.x), Math.round(step.y), Math.round(step.width), Math.round(step.height)] : null)
            .toEqual(['attack.png', 652, 340, 617, 740])
    })

    it('stand each in its share of the width, fitted to a box shrunk for two, after the characters', () => {
        const stage = { ...EMPTY_STAGE, foes, characters: [character({ characterId: 'ada' })] }
        const steps = stagePictureLayout(stage, catalog, url => sizes[url] ?? null, () => undefined, true)
        const width = 1920 / 3 - 32

        expect(stagePictureUrls({ ...EMPTY_STAGE, foes }, catalog, true)).toEqual(['idle.png', 'attack.png'])
        const rounded = steps.slice(2).map(step => step.kind === 'image'
            ? { ...step, x: Math.round(step.x), y: Math.round(step.y), width: Math.round(step.width), height: Math.round(step.height) }
            : step)

        expect(rounded).toEqual([
            {
                kind: 'image',
                url: 'idle.png',
                x: Math.round(640 - width / 2),
                y: Math.round(1080 - width * 1.2),
                width: Math.round(width),
                height: Math.round(width * 1.2),
                mirroredAround: null,
                filter: 'none',
            },
            { kind: 'image', url: 'attack.png', x: 1080, y: 600, width: 400, height: 480, mirroredAround: null, filter: 'none' },
        ])
    })

    it('are left out of an ordinary scene', () => {
        expect(stagePictureUrls({ ...EMPTY_STAGE, foes }, catalog)).toEqual([])
        expect(layoutOf({ foes }, sizes)).toEqual([EMPTY_FILL])
    })
})

describe('the cover colour', () => {
    it('is white when named, black otherwise', () => {
        expect(coverColour('white')).toBe('#fff')
        expect(coverColour('black')).toBe('#000')
        expect(coverColour(null)).toBe('#000')
    })
})

describe('the layers around the scene', () => {
    it('hide the cover without one, and fade it in its colour over the fade\'s time', () => {
        expect(coverStyle(EMPTY_STAGE)).toEqual({ background: '#000', opacity: 0, transitionDuration: '0ms' })
        expect(coverStyle({ ...EMPTY_STAGE, cover: 'white', coverFadeMs: 600 }))
            .toEqual({ background: '#fff', opacity: 1, transitionDuration: '600ms' })
    })

    it('play the music\'s file, none without music or without a file', () => {
        const music = { musicUrl: (musicId: string) => musicId === 'rain' ? 'rain.ogg' : null }

        expect(musicUrlOf(EMPTY_STAGE, music)).toBeNull()
        expect(musicUrlOf({ ...EMPTY_STAGE, musicId: 'rain' }, music)).toBe('rain.ogg')
        expect(musicUrlOf({ ...EMPTY_STAGE, musicId: 'wind' }, music)).toBeNull()
    })

    it('play a track once, counting such tracks in a row, or in a loop', () => {
        const music = { musicUrl: () => 'victory.ogg' }

        expect(musicHeardOf({ ...EMPTY_STAGE, musicId: 'victory', musicOnce: 2 }, music)).toEqual({ url: 'victory.ogg', once: 2 })
        expect(musicHeardOf({ ...EMPTY_STAGE, musicId: 'victory' }, music)).toEqual({ url: 'victory.ogg', once: 0 })
    })
})
