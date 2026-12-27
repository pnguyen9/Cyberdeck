import { describe, expect, it } from 'vitest'
import { viewParts, viewSize, type ViewPart } from '../src/player/viewSheets'
import type { DrawnLayer, WalkScene } from '../src/player/walkScene'

const SIZE = { width: 1600, height: 900 }
const still = () => false

const piece = (id: string, light = 1): DrawnLayer => ({ id, light, kind: 'piece', url: `${id}.svg`, isMirrored: false })
const standing = (id: string, url: string | null): DrawnLayer =>
    ({ id, light: 1, kind: 'standing', url, name: 'Rusty key', box: { left: 25, top: 50, width: 50, height: 25 } })

function scene(given: Partial<WalkScene>): WalkScene {
    return { key: '1,1 north', pictureUrl: null, backdropUrl: 'backdrop.svg', layers: [], darkness: 0, blackPast: null, ...given }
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
            kind: 'dimmed', light: 0.3, pictures: [{ url: 'left 2.svg' }, { url: 'steps.gif', fit: 'floor', place }],
        })
    })

    it('darken together the pictures as dim as each other, one after the other', () => {
        const layers = [piece('front 3', 0.3), piece('left 2', 0.3), piece('right 2', 0.6), piece('left 1')]
        const [part] = viewParts(scene({ layers }), SIZE, still)
        const steps = part?.kind === 'sheet' ? part.sheet.steps : []

        expect(steps.map(step => step.kind === 'dimmed' ? [step.light, step.pictures.map(picture => picture.url)] : step.kind)).toEqual([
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

    it('are black past the light, the floor and ceiling of the fading square as dim as its walls, all of it behind them', () => {
        const blacks = (square: number, light: number) => {
            const [part] = viewParts(scene({ layers: [piece('left 0')], blackPast: { square, light } }), SIZE, still)

            expect(layersOf(part)).toEqual(['backdrop', 'black', 'piece left 0'])
            return part?.kind === 'sheet' ? part.sheet.steps.flatMap(step => step.kind === 'fill' ? [[Math.round(step.box.height), step.colour[3]]] : []) : []
        }

        expect(blacks(1, 0.25)).toEqual([[486, 0.75], [333, 1]])
        expect(blacks(2, 0)).toEqual([[333, 1], [254, 1]])
        expect(blacks(0, 0)).toEqual([[486, 1]])
    })

    it('draw the engine’s sketch darker with distance and with less light', () => {
        const wall = (id: string, depth: number, light: number): DrawnLayer =>
            ({ id, light, kind: 'sketch', shapes: [{ id, points: '0,0 1,0 1,1', kind: 'front', isDoor: false, depth }] })
        const [part] = viewParts(scene({ backdropUrl: null, layers: [wall('near', 0, 1), wall('far', 2, 1), wall('dim', 2, 0.5)] }), SIZE, still)
        const reds = part?.kind === 'sheet' ? part.sheet.steps.flatMap(step => step.kind === 'polygon' ? [Math.round(step.fill[0])] : []) : []

        expect(reds).toEqual([122, 85, 42])
    })
})
