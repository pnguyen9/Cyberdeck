import { describe, expect, it } from 'vitest'
import { countingEnvironment } from '../../src/index'
import { countersOfImport } from '../../src/storing/counterRegistry'
import { decisionsOfImport } from '../../src/storing/decisionRegistry'
import { listReadingOf } from '../../src/storing/listReading'
import { listsOfImport } from '../../src/storing/listRegistry'
import { askedNamesOfImport, NameRegistry } from '../../src/storing/nameRegistries'
import { StyleRegistry } from '../../src/storing/styleRegistry'
import { importLines, NOW } from './storingFixture'

const environment = () => countingEnvironment({ date: NOW })

describe('decisionsOfImport', () => {
    it('declares decisions, a value written twice kept once, then adds what choices offer', () => {
        const { result, nodes } = importLines([
            '[decision: Mood = calm | Calm | angry]',
            '[choice: Mood]',
            '> Shout = furious',
            '[choice: Answer]',
            '> Yes = Truth',
        ])
        const decisions = decisionsOfImport([], result.decisions, nodes, environment())

        expect(decisions.find('mood').values.map(value => value.name)).toEqual(['calm', 'angry', 'furious'])
        expect(decisions.find('Answer')).toMatchObject({ implicit: true, multiple: false, values: [{ name: 'Truth' }] })
    })

    it('keeps the identifiers of a decision declared again and of the values it still has', () => {
        const first = decisionsOfImport([], importLines(['[decision: Mood = calm | angry]']).result.decisions, [], environment())
        const again = decisionsOfImport(first.all(), importLines(['[decision: mood = Calm | sad]']).result.decisions, [], environment())
        const [calm] = first.find('Mood').values

        expect(again.find('Mood')).toMatchObject({
            id: first.find('Mood').id,
            name: 'mood',
            values: [{ id: calm?.id, name: 'calm' }, { name: 'sad' }],
        })
    })

    it('throws on a decision or a value nobody made', () => {
        const decisions = decisionsOfImport([], importLines(['[decision: Mood = calm]']).result.decisions, [], environment())

        expect(() => decisions.find('Weather')).toThrow('Weather')
        expect(() => decisions.findValue(decisions.find('Mood'), 'sad')).toThrow('sad')
    })
})

describe('countersOfImport', () => {
    it('declares counters, then makes those that adding, a grid and asking for a number count in', () => {
        const { result, nodes } = importLines([
            '[counter: Money = 1.50]',
            '[add: Trust 2]',
            '[ask number: Bet = 1.5, from 1 to 10]',
            '[list: Shown = 2 × back]',
            '[choice: Cell grid 2 × 1 from Shown with tile]',
        ])
        const counters = countersOfImport([], result.counters, nodes, environment(), () => false)

        expect(counters.all().map(counter => [counter.name, counter.initial, counter.implicit ?? false])).toEqual([
            ['Money', 150, false],
            ['Trust', 0, true],
            ['Bet', 0, true],
            ['Cell', 0, true],
        ])
        expect(counters.find('bet').decimals).toBe(1)
    })

    it('makes a clock counter the text shows, unless a decision bears its name', () => {
        const { result, nodes } = importLines(['It is {hour} o’clock.'])

        const counters = (isDecision: (name: string) => boolean) =>
            countersOfImport([], result.counters, nodes, environment(), isDecision).all()

        expect(counters(() => false)).toMatchObject([{ name: 'hour', clock: 'hour', implicit: true }])
        expect(counters(name => name === 'hour')).toEqual([])
    })
})

describe('listReadingOf', () => {
    const reading = () => {
        const { result, nodes } = importLines(['[list: Board = 2 × none]', '[decision: Animal = cat | dog]', '[counter: Cell = 1]'])
        const decisions = decisionsOfImport([], result.decisions, nodes, environment())
        const counters = countersOfImport([], result.counters, nodes, environment(), name => decisions.has(name))

        return { decisions, counters, reading: listReadingOf(listsOfImport([], result.lists, environment()), decisions, counters) }
    }

    it('splits a place from the list it belongs to', () => {
        expect(reading().reading.splitPlace('board 2')).toEqual({ list: 'Board', place: '2' })
        expect(reading().reading.splitPlace('Cell')).toBeNull()
    })

    it('reads a place as a number or a counter', () => {
        const { reading: listReading, counters } = reading()

        expect(listReading.listPlace(' 2 ')).toEqual({ type: 'number', number: 2 })
        expect(listReading.listPlace('Cell')).toEqual({ type: 'counter', counterId: counters.find('Cell').id })
    })

    it('reads a value as text, or in braces as what a place, a decision or a counter holds', () => {
        const { reading: listReading, decisions, counters } = reading()
        const board = listReading.lists.find('Board')

        expect(listReading.listValue(' cat ')).toEqual({ type: 'text', text: 'cat' })
        expect(listReading.listValue('{Board Cell}')).toEqual({
            type: 'item',
            listId: board.id,
            place: { type: 'counter', counterId: counters.find('Cell').id },
        })
        expect(listReading.listValue('{Animal}')).toEqual({ type: 'decision', decisionId: decisions.find('Animal').id })
        expect(listReading.listValue('{Cell}')).toEqual({ type: 'counter', counterId: counters.find('Cell').id })
    })
})

describe('listsOfImport', () => {
    it('gives a list declared again what it starts with, keeping its identifier', () => {
        const first = listsOfImport([], importLines(['[list: Hand = cat | dog]']).result.lists, environment())
        const again = listsOfImport(first.all(), importLines(['[list: hand = fox]']).result.lists, environment())

        expect(again.all()).toEqual([{ id: first.find('Hand').id, name: 'hand', initial: ['fox'] }])
        expect(() => again.find('Deck')).toThrow('Deck')
    })
})

describe('askedNamesOfImport', () => {
    it('makes a name on its first [ask] and keeps the latest default given', () => {
        const { nodes } = importLines(['[ask: Hero = Alex]', '[ask: hero = Sam]', '[ask: Rival]'])
        const askedNames = askedNamesOfImport([], nodes, environment())

        expect(askedNames.all().map(asked => [asked.name, asked.defaultName])).toEqual([['Hero', 'Sam'], ['Rival', '']])
        expect(() => askedNames.find('Friend')).toThrow('Friend')
    })
})

describe('NameRegistry', () => {
    it('makes an entry when first named, and finds it again ignoring case', () => {
        const endings = new NameRegistry([{ id: 'ending-1', name: 'Alone' }], environment())

        expect(endings.idOf('ALONE')).toBe('ending-1')
        expect(endings.idOf('Together')).toBe(endings.idOf('together'))
        expect(endings.all().map(entry => entry.name)).toEqual(['Alone', 'Together'])
    })
})

describe('StyleRegistry', () => {
    it('declares styles, keeping the identifier of one declared again', () => {
        const styles = new StyleRegistry([{ id: 'style-1', name: 'Loud', properties: ['large'] }], [
            { sourceLine: 1, name: 'loud', properties: ['huge'] },
            { sourceLine: 2, name: 'Ghost', properties: ['plain'] },
        ], environment())

        expect(styles.all().map(style => [style.id, style.name, style.properties])).toEqual([
            ['style-1', 'loud', ['huge']],
            ['id-1', 'Ghost', ['plain']],
        ])
    })

    it('makes a style named after one property, or after a class of the project’s CSS, on first use', () => {
        const styles = new StyleRegistry([], [], environment(), new Set(['phantom']))

        expect(styles.idOf('italic')).toBe(styles.idOf('Italic'))
        expect(styles.idOf('phantom')).toBeDefined()
        expect(styles.all()).toMatchObject([
            { name: 'italic', properties: ['italic'], implicit: true },
            { name: 'phantom', properties: [], implicit: true },
        ])
        expect(() => styles.idOf('ghost')).toThrow('ghost')
    })
})
