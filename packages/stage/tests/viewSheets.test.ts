import { describe, expect, it } from 'vitest'
import { laneFalls, sideFalloff } from '../src/player/lightFall'
import { viewParts, viewSize, type ViewPart } from '../src/player/viewSheets'
import type { DrawnLayer, WalkScene } from '../src/player/walkScene'

const SIZE = { width: 1600, height: 900 }
const still = () => false

const piece = (id: string, light = 1): DrawnLayer => ({ id, light, kind: 'piece', url: `${id}.svg`, isMirrored: false })
const standing = (id: string, url: string | null): DrawnLayer =>
    ({ id, light: 1, kind: 'standing', url, name: 'Rusty key', box: { left: 25, top: 50, width: 50, height: 25 } })

function scene(given: Partial<WalkScene>): WalkScene {
    return { key: '1,1 north', pictureUrl: null, backdropUrl: 'backdrop.svg', layers: [], darkness: 0, lightFall: null, ...given }
}

const layersOf = (part: ViewPart | undefined) => part?.kind === 'sheet' ? part.sheet.layers : part?.kind

describe('the size a dungeon’s view is drawn at', () => {
    it('follows a small window and stops at the wall sets’ own size, whatever the screen, keeping their shape', () => {
        expect(viewSize(3840)).toEqual({ width: 1600, height: 900 })
        expect(viewSize(1601)).toEqual({ width: 1600, height: 900 })
        expect(viewSize(790)).toEqual({ width: 800, height: 450 })
        expect(viewSize(0)).toEqual({ width: 16, height: 9 })
    })
})

describe('the parts of a dungeon’s view', () => {
    it('are one sheet for every wall and picture seen, the farthest first', () => {
        const parts = viewParts(scene({ layers: [piece('front 2', 0.3), piece('left 0'), standing('standing 0 0', 'crate.svg')] }), SIZE, still)

        expect(parts.map(layersOf)).toEqual([['backdrop', 'piece front 2 at 0.3', 'piece left 0', 'standing 0 0']])
        const [part] = parts

        expect(part?.kind === 'sheet' ? part.sheet.steps.at(-1) : null).toEqual({
            kind: 'image', url: 'crate.svg', box: { left: 400, top: 450, width: 800, height: 225 }, fit: 'standing', isMirrored: false,
        })
    })

    it('draw a picture lying on the floor, dimmed as the walls beside it, even one that moves by itself', () => {
        const place = { depth: 2, lane: 0, quarterTurns: 1 }
        const [part, ...others] = viewParts(
            scene({ layers: [piece('left 2', 0.3), { id: 'standing 2 0', light: 0.3, kind: 'floor', url: 'steps.gif', place }] }),
            SIZE,
            url => url === 'steps.gif',
        )

        expect(others).toEqual([])
        expect(part?.kind === 'sheet' ? part.sheet.steps.at(-1) : null).toMatchObject({
            kind: 'darkened', shade: 0.3, drawn: [{ url: 'left 2.svg' }, { url: 'steps.gif', fit: 'floor', place }],
        })
    })

    it('draw the pictures lying on the floor before its shade where the light falls off, so that they darken with it', () => {
        const place = { depth: 1, lane: 0, quarterTurns: 0 }
        const onFloor: DrawnLayer = { id: 'standing 1 0', light: 0.4, kind: 'floor', url: 'steps.svg', place }
        const [part] = viewParts(scene({ lightFall: laneFalls(1, 0.4, () => 'goesOn'), layers: [piece('front 2', 0.4), onFloor] }), SIZE, still)

        expect(layersOf(part)).toEqual(['backdrop', 'floor standing 1 0', 'black', 'piece front 2 at 0.4'])
    })

    it('darken together the pictures as dim as each other, one after the other', () => {
        const layers = [piece('front 3', 0.3), piece('left 2', 0.3), piece('right 2', 0.6), piece('left 1')]
        const [part] = viewParts(scene({ layers }), SIZE, still)
        const steps = part?.kind === 'sheet' ? part.sheet.steps : []

        const urlsOf = (drawn: readonly object[]) => drawn.map(picture => 'url' in picture ? picture.url : null)

        expect(steps.map(step => step.kind === 'darkened' ? [step.shade, urlsOf(step.drawn)] : step.kind)).toEqual([
            'image', [0.3, ['front 3.svg', 'left 2.svg']], [0.6, ['right 2.svg']], 'image',
        ])
        expect(layersOf(part)).toEqual(['backdrop', 'piece front 3 at 0.3', 'piece left 2 at 0.3', 'piece right 2 at 0.6', 'piece left 1'])
    })

    it('leave what moves by itself, and the name of a picture without a file, at their place between two sheets', () => {
        const layers = [piece('front 2'), standing('standing 1 0', 'flames.gif'), piece('left 0'), standing('standing 0 0', null)]
        const parts = viewParts(scene({ layers }), SIZE, url => url === 'flames.gif')

        expect(parts.map(layersOf)).toEqual([['backdrop', 'piece front 2'], 'moving', ['piece left 0'], 'name'])
    })

    it('are the author’s drawn view alone where there is one, and the dark over all in the dark', () => {
        expect(viewParts(scene({ pictureUrl: 'door.png', backdropUrl: null }), SIZE, still).map(layersOf)).toEqual([['picture']])
        expect(viewParts(scene({ darkness: 0.5 }), SIZE, still).map(layersOf)).toEqual([['backdrop', 'dark']])
    })

    it('shade the floor to black where the light falls off, and once the walls along it alike, those of pieces and sketched', () => {
        const falls = laneFalls(1, 0.4, () => 'goesOn')
        const falloff = sideFalloff({ square: 0, near: 1, far: 0.4 }, 1)
        const sketched: DrawnLayer = {
            id: 'right 0', light: 1, kind: 'sketch', shapes: [{ id: 'right 0', points: '0,0 1,0 1,1', kind: 'side', isDoor: false, depth: 0 }], falloff,
        }
        const layers = [{ ...piece('left 0'), falloff }, sketched, piece('front 1')] as DrawnLayer[]
        const [part] = viewParts(scene({ lightFall: falls, layers }), SIZE, still)
        const steps = part?.kind === 'sheet' ? part.sheet.steps : []

        expect(layersOf(part)).toEqual(['backdrop', 'black', 'piece left 0', 'sketch right 0', 'piece front 1'])
        expect(steps.map(step => step.kind === 'darkened' ? step.drawn.map(wall => wall.kind) : step.kind)).toEqual([
            'image', 'floorShades', ['image', 'polygon'], 'image',
        ])
    })

    it('draw the engine’s sketch darker with distance and with less light', () => {
        const wall = (id: string, depth: number, light: number): DrawnLayer =>
            ({ id, light, kind: 'sketch', shapes: [{ id, points: '0,0 1,0 1,1', kind: 'front', isDoor: false, depth }] })
        const [part] = viewParts(scene({ backdropUrl: null, layers: [wall('near', 0, 1), wall('far', 2, 1), wall('dim', 2, 0.5)] }), SIZE, still)
        const reds = part?.kind === 'sheet' ? part.sheet.steps.flatMap(step => step.kind === 'polygon' ? [Math.round(step.fill[0])] : []) : []

        expect(reds).toEqual([122, 85, 42])
    })
})
