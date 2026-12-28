import { describe, expect, it } from 'vitest'
import { EMPTY_STAGE, required, type ShownGauge, type StageState } from '@cyberdeck/core'
import { besideColumns, partyPlace, rowCards } from '../src/player/partyCards'
import { characterLayersShown } from '../src/player/characterLayersShown'
import { gaugeCorners } from '../src/player/gaugeLayout'

const CATALOG = {
    characterName: (characterId: string) => ({ bryn: 'Bryn', ash: 'ash' })[characterId] ?? '?',
    expressionName: (_characterId: string, expressionId: string) => expressionId,
    expressionUrl: (characterId: string, expressionId: string) => characterId === 'ash' ? null : `pictures/${characterId}-${expressionId}`,
}
const MESSAGES = {
    gaugePercent: ({ percent }: { percent: number }) => `${String(percent)} %`,
    gaugeNumbers: ({ held, maximum }: { held: string | number; maximum: string | number }) => `${String(held)} of ${String(maximum)}`,
}

function gauge(counterId: string, characterId: string | null): ShownGauge {
    const numbers = { held: '15', maximum: '30' }

    return { counterId, label: counterId, share: 0.5, numbers, place: 'top left', color: null, characterId, letter: null, onParty: false }
}

describe('the party\'s cards', () => {
    const stage: StageState = {
        ...EMPTY_STAGE,
        party: [{ characterId: 'bryn', expressionId: 'hurt' }, { characterId: 'ash', expressionId: 'normal' }],
        layers: {
            bryn: {
                frame: { characterId: 'gilded', expressionId: 'normal' },
                overlays: [{ picture: { characterId: 'haze', expressionId: 'normal' }, behind: true }],
            },
        },
    }
    const gauges = [gauge('Bryn HP', 'bryn'), gauge('Gold', null), gauge('Ash HP', 'ash')]

    it('show each member in order, its picture or its initial, the gauges standing on it and the pictures laid on it', () => {
        const cards = rowCards('party', stage, gauges, CATALOG, MESSAGES)

        expect(cards.map(card => [card.name, card.pictureName, card.imageUrl, card.initial])).toEqual([
            ['Bryn', 'Bryn, hurt', 'pictures/bryn-hurt', 'B'],
            ['ash', 'ash, normal', null, 'A'],
        ])
        expect(cards.map(card => card.gauges.map(row => [row.label, row.valueText]))).toEqual([[['Bryn HP', '15 of 30']], [['Ash HP', '15 of 30']]])
        expect(cards[0]?.layers.overlays).toEqual([{ url: 'pictures/haze-normal', behind: true }])
        expect(cards[0]?.layers.frame?.style.borderImage).toBe('url("pictures/gilded-normal") 30% / 20px stretch')
        expect(cards[1]?.layers).toEqual({ frame: null, overlays: [] })
    })

    it('draw a framed card\'s picture inside the frame\'s edges, and an unframed one across the whole card', () => {
        const [bryn, ash] = rowCards('party', stage, gauges, CATALOG, MESSAGES)
        const frameWidth = required(bryn).layers.frame?.style.borderWidth

        expect(frameWidth).toBe('20px')
        expect(required(bryn).pictureStyle).toEqual({ padding: frameWidth })
        expect(required(ash).pictureStyle).toEqual({})
    })

    it('leave the corners the gauges that stand on a card', () => {
        expect(gaugeCorners(gauges, MESSAGES).flatMap(corner => corner.gauges.map(row => row.label))).toEqual(['Gold'])
    })

    it('draw a frame without a file as an outline, and leave out an overlay without one', () => {
        const layers = characterLayersShown(
            { frame: { characterId: 'ash', expressionId: 'normal' }, overlays: [{ picture: { characterId: 'ash', expressionId: 'normal' }, behind: false }] },
            CATALOG,
            48,
        )

        expect(layers).toEqual({ frame: { style: { border: '48px solid rgb(255 255 255 / 0.45)' } }, overlays: [] })
    })

    it('stand beside a framed view unless hidden there, along the bottom edge, or along the top when told; nowhere without a party', () => {
        expect(partyPlace(stage, true)).toBe('beside')
        expect(partyPlace({ ...stage, partyAtTop: true }, true)).toBe('beside')
        expect(partyPlace({ ...stage, partyHiddenWhileWalking: true }, true)).toBeNull()
        expect(partyPlace({ ...stage, partyHiddenWhileWalking: true }, false)).toBe('bottom')
        expect(partyPlace(stage, false)).toBe('bottom')
        expect(partyPlace({ ...stage, partyAtTop: true }, false)).toBe('top')
        expect(partyPlace(EMPTY_STAGE, false)).toBeNull()
    })

    it('stand beside a framed view in two columns, the first half of the party on the left, the rest on the right, nothing filling a column', () => {
        const [bryn, ash] = rowCards('party', stage, gauges, CATALOG, MESSAGES)
        const names = (columns: ReturnType<typeof besideColumns>) => [columns.left.map(card => card.name), columns.right.map(card => card.name)]

        expect(names(besideColumns([required(bryn)]))).toEqual([['Bryn'], []])
        expect(names(besideColumns([required(bryn), required(ash)]))).toEqual([['Bryn'], ['ash']])
        expect(names(besideColumns([required(bryn), required(bryn), required(ash)]))).toEqual([['Bryn', 'Bryn'], ['ash']])
        expect(names(besideColumns([required(bryn), required(bryn), required(ash), required(ash)]))).toEqual([['Bryn', 'Bryn'], ['ash', 'ash']])
        expect(names(besideColumns([required(bryn), required(bryn), required(bryn), required(ash), required(ash)])))
            .toEqual([['Bryn', 'Bryn', 'Bryn'], ['ash', 'ash']])
    })
})
