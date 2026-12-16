import { describe, expect, it } from 'vitest'
import { gridPicturesOf, type Character, type StoredGrid } from '../src/index'

const tile: Character = {
    id: 'tile',
    name: 'tile',
    expressions: [{ id: 'back', name: 'back', assetId: null }, { id: 'open', name: 'open', assetId: 'file-open' }],
    drawnFacing: null,
}
const gridOf = (characterId: string | null): StoredGrid =>
    ({ type: 'grid', id: 'grid', counterId: 'cell', columns: 2, rows: 1, listId: 'shown', characterId })

describe('the pictures a grid may show', () => {
    it('are every picture of its character, each with the character', () => {
        expect(gridPicturesOf(gridOf('tile'), [tile]).map(({ character, expression }) => `${character.name} ${expression.name}`))
            .toEqual(['tile back', 'tile open'])
    })

    it('are none for a grid without a character, one whose character is gone, or another node', () => {
        expect(gridPicturesOf(gridOf(null), [tile])).toEqual([])
        expect(gridPicturesOf(gridOf('gone'), [tile])).toEqual([])
        expect(gridPicturesOf({ type: 'stage', id: 'stage', commands: [] }, [tile])).toEqual([])
    })
})
