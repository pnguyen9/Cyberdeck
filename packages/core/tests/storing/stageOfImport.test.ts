import { describe, expect, it } from 'vitest'
import { required } from '../../src/shared/required'
import { stageCommandOf } from '../../src/storing/stageOfImport'
import { firstOfType, storingOf } from './storingFixture'

describe('stageOfImport', () => {
    it('names a character as its speech writes it, though a directive named it first', () => {
        const { stage } = storingOf(['[enter: marie]', '— Marie: Hi.'])

        expect(stage.characters.map(character => character.name)).toEqual(['Marie'])
    })

    it('gives a grid’s character a picture for each value its list may hold', () => {
        const { stage } = storingOf([
            '[list: Shown = 2 × back]',
            '[decision: Animal = cat | dog]',
            '[choice: Cell grid 2 × 1 from Shown with tile]',
            '[set: Shown Cell = open]',
            '[set: Shown 1 = {Animal}]',
            '[add: Shown = fox]',
        ])
        const tile = stage.characters.find(character => character.name === 'tile')

        expect(tile?.expressions.map(expression => expression.name)).toEqual(['back', 'open', 'fox', 'cat', 'dog'])
    })

    it('lets a character show another’s pictures', () => {
        const { stage } = storingOf(['[character: card1 = card]', '[enter: card1]', 'Text.'])
        const [card, card1] = stage.characters

        expect([card?.name, card1?.name]).toEqual(['card', 'card1'])
        expect(card1?.picturesFrom).toBe(card?.id)
    })

    it('makes a character a text names in its language, named as its speech writes it', () => {
        const { stage } = storingOf(['[character: marie as Mary]', '— Marie: Hi.'])

        expect(stage.characters.map(character => character.name)).toEqual(['Marie'])
    })
})

describe('stageCommandOf', () => {
    it('names what a directive uses by identifier', () => {
        const { stage, nodes } = storingOf(['[bg: rooftop]', 'Text.'])
        const directive = required(firstOfType(nodes, 'page').directivesBefore[0])

        expect(stageCommandOf(directive, stage)).toEqual({
            type: 'background',
            backgroundId: stage.backgrounds[0]?.id,
        })
    })

    it('throws on a directive the import reported', () => {
        const { stage } = storingOf(['Text.'])

        expect(() => stageCommandOf({ name: 'nonsense', arguments: [] }, stage)).toThrow('nonsense')
    })
})
