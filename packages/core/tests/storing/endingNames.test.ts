import { describe, expect, it } from 'vitest'
import { withEndingNames } from '../../src/storing/endingNames'
import { importLines } from './storingFixture'

describe('withEndingNames', () => {
    it('gives an ending what players read of it in the language of the text, keeping its other languages', () => {
        const { nodes } = importLines(['[ending: The Empty Room = La Chambre vide]'])
        const endings = [
            { id: 'ending-1', name: 'the empty room', translations: { de: 'Das leere Zimmer' } },
            { id: 'ending-2', name: 'Alone' },
        ]

        expect(withEndingNames(endings, nodes, 'fr')).toEqual([
            { id: 'ending-1', name: 'the empty room', translations: { de: 'Das leere Zimmer', fr: 'La Chambre vide' } },
            { id: 'ending-2', name: 'Alone' },
        ])
    })
})
