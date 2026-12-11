import { describe, expect, it } from 'vitest'
import type { StoryNode } from '../../src/index'
import { storeNodes } from '../../src/storing/storeNodes'
import { storingOf } from './storingFixture'

const DECLARATIONS = [
    '[decision: Mood = calm | angry]',
    '[decision: Other = calm | angry]',
    '[decision multi: Dealt = calm | angry]',
    '[counter: Money = 1.50]',
    '[counter: Bet = 1]',
    '[list: Board = 2 × none]',
    '[ask: Hero = Alex]',
]

/** The last line stored after the declarations, alone. */
function storedLast(line: string, extraLines: readonly string[] = []) {
    const storing = storingOf([...DECLARATIONS, ...extraLines, line])
    const last = storing.result.chapters.at(-1)?.nodes.at(-1) as StoryNode
    const [stored] = storeNodes([last], storing)

    return { stored, storing }
}

describe('storeNodes: setting', () => {
    it('sets a place of a list', () => {
        const { stored, storing } = storedLast('[set: Board 1 = cat]')

        expect(stored).toMatchObject({
            type: 'list',
            listId: storing.reading.lists.find('Board').id,
            change: { type: 'set', place: { type: 'number', number: 1 }, value: { type: 'text', text: 'cat' } },
        })
    })

    it('sets a counter to a number in its units, a random number, another counter or a list’s item', () => {
        const { storing } = storedLast('Text.')

        expect(storedLast('[set: Money = 2]').stored).toMatchObject({ type: 'count', operation: 'set', amount: 200 })
        expect(storedLast('[set: Money = random 1 2]').stored).toMatchObject({ type: 'count', operation: 'random', amount: 100, maximum: 200 })
        expect(storedLast('[set: Money = {Bet}]').stored).toMatchObject({
            operation: 'set',
            amount: 0,
            from: { counterId: storing.counters.find('Bet').id, factor: 1 },
        })
        expect(storedLast('[set: Money = {Board 2}]').stored).toMatchObject({
            operation: 'set',
            fromItem: { listId: storing.reading.lists.find('Board').id, place: { type: 'number', number: 2 } },
        })
    })

    it('sets a decision to a value, to another decision’s, or to one drawn at random', () => {
        const { stored, storing } = storedLast('[set: Mood = angry]')
        const mood = storing.decisions.find('Mood')

        expect(stored).toMatchObject({ type: 'set', decisionId: mood.id, valueId: mood.values[1]?.id })

        expect(storedLast('[set: Mood = {Other}]').stored).toMatchObject({
            type: 'copy',
            decisionId: mood.id,
            fromDecisionId: storing.decisions.find('Other').id,
        })
        expect(storedLast('[set: Mood = random not in Dealt]').stored).toMatchObject({
            type: 'draw',
            decisionId: mood.id,
            notInDecisionId: storing.decisions.find('Dealt').id,
        })
    })
})

describe('storeNodes: counting', () => {
    it('adds a number in the counter’s units, or another counter times a factor', () => {
        expect(storedLast('[add: Money 0.25]').stored).toMatchObject({ type: 'count', operation: 'add', amount: 25 })

        const { stored, storing } = storedLast('[add: Money {Bet} * 2.5]')

        expect(stored).toMatchObject({ operation: 'add', amount: 0, from: { counterId: storing.counters.find('Bet').id, factor: 2.5 } })
    })

    it('asks for a number with its default and bounds in the counter’s units', () => {
        const { stored, storing } = storedLast('[ask number: Money = 10.00, from 0.50 to {Bet}]')

        expect(stored).toMatchObject({
            type: 'askNumber',
            counterId: storing.counters.find('Money').id,
            defaultAmount: 1000,
            minimum: { type: 'amount', amount: 50 },
            maximum: { type: 'counter', counterId: storing.counters.find('Bet').id },
        })
    })

    it('shows a gauge of a counter up to its maximum, or no gauge', () => {
        const { stored, storing } = storedLast('[gauge: Money / {Bet} bottom right numbers]')

        expect(stored).toMatchObject({
            type: 'gauge',
            counterId: storing.counters.find('Money').id,
            shown: { maximum: { type: 'counter', counterId: storing.counters.find('Bet').id }, numbers: true },
        })
        expect(storedLast('[gauge: none]').stored).toMatchObject({ type: 'gauge', counterId: null, shown: null })
    })

    it('stores a grid with its counter, list and tiles’ character', () => {
        const { stored, storing } = storedLast('[choice: Cell grid 2 × 1 from Board with tile]')

        expect(stored).toMatchObject({
            type: 'grid',
            counterId: storing.counters.find('Cell').id,
            columns: 2,
            rows: 1,
            listId: storing.reading.lists.find('Board').id,
            characterId: storing.stage.characters.find(character => character.name === 'tile')?.id,
        })
    })
})

describe('storeNodes: lists', () => {
    it('adds to, shuffles, takes from and empties a list', () => {
        const { storing } = storedLast('Text.')
        const boardId = storing.reading.lists.find('Board').id

        expect(storedLast('[add: Board = cat]').stored).toMatchObject({
            type: 'list',
            listId: boardId,
            change: { type: 'add', value: { type: 'text', text: 'cat' } },
        })
        expect(storedLast('[shuffle: Board]').stored).toMatchObject({ type: 'list', listId: boardId, change: { type: 'shuffle' } })
        expect(storedLast('[take: Bet = first of Board]').stored).toMatchObject({
            type: 'take',
            listId: boardId,
            end: 'first',
            into: { type: 'counter', counterId: storing.counters.find('Bet').id },
        })
        expect(storedLast('[take: Mood = first of Board]').stored).toMatchObject({
            into: { type: 'decision', decisionId: storing.decisions.find('Mood').id },
        })
        expect(storedLast('[unset: Board]').stored).toMatchObject({ type: 'list', listId: boardId, change: { type: 'clear' } })
    })

    it('unsets one value of a decision, or all', () => {
        const { stored, storing } = storedLast('[unset: Dealt = calm]')
        const dealt = storing.decisions.find('Dealt')

        expect(stored).toMatchObject({ type: 'unset', decisionId: dealt.id, valueId: dealt.values[0]?.id })
        expect(storedLast('[unset: Dealt]').stored).toMatchObject({ type: 'unset', decisionId: dealt.id, valueId: null })
    })
})

describe('storeNodes: the rest', () => {
    it('gives each option of a choice its own identifier, value and condition', () => {
        const storing = storingOf([...DECLARATIONS, '[choice: Mood]', '> Stay = calm', '> Shout = angry [if: Money > 1]'])
        const [stored] = storeNodes(storing.result.chapters.flatMap(chapter => chapter.nodes).filter(node => node.type === 'choice'), storing)
        const mood = storing.decisions.find('Mood')

        expect(stored).toMatchObject({
            type: 'choice',
            decisionId: mood.id,
            options: [
                { text: 'Stay', valueId: mood.values[0]?.id, condition: null },
                { text: 'Shout', valueId: mood.values[1]?.id, condition: { type: 'counter', operator: '>', amount: 100 } },
            ],
        })
    })

    it('stores a page’s speaker and styled spans by identifier', () => {
        const { stored, storing } = storedLast('— Marie: [style: italic]Hi[style: none].')

        expect(stored).toMatchObject({
            type: 'page',
            speakerId: storing.stage.characters.find(character => character.name === 'Marie')?.id,
            styles: [{ styleId: storing.styles.idOf('italic') }],
        })
    })

    it('stores asked names, endings and memories by identifier', () => {
        const { storing } = storedLast('Text.')

        expect(storedLast('[ask: Hero]').stored).toMatchObject({ type: 'ask', askedNameId: storing.askedNames.find('Hero').id })
        expect(storedLast('[ending: Alone]').stored).toMatchObject({ type: 'ending' })
        expect(storedLast('[remember: The letter]').stored).toMatchObject({ type: 'remember' })
        expect(storedLast('[forget: The letter]').stored).toMatchObject({ type: 'remember', forget: true })
    })

    it('stores what a chapter’s definitions define by identifier', () => {
        const storing = storingOf(['# One', '[decision: Mood = calm]', '[counter: Money = 1]', '[style: Loud = large]', 'Text.'])
        const stored = storeNodes(storing.result.chapters.flatMap(chapter => chapter.nodes), storing)

        expect(stored.filter(node => node.type === 'definition')).toMatchObject([
            { kind: 'decision', definedId: storing.decisions.find('Mood').id },
            { kind: 'counter', definedId: storing.counters.find('Money').id },
            { kind: 'style', definedId: storing.styles.idOf('Loud') },
        ])
    })

    it('stores a loop’s and a condition’s nodes inside them', () => {
        const storing = storingOf([...DECLARATIONS, '[loop]', '[if: Mood is calm]', '[break]', '[end]', '[end]'])
        const stored = storeNodes(storing.result.chapters.flatMap(chapter => chapter.nodes), storing)

        expect(stored.at(-1)).toMatchObject({
            type: 'loop',
            nodes: [{ type: 'condition', branches: [{ condition: { type: 'is' }, nodes: [{ type: 'break' }] }] }],
        })
    })

    it('throws on a scene nobody gave an identifier', () => {
        expect(() => storedLast('[play: Nowhere]')).toThrow('Nowhere')
    })
})
