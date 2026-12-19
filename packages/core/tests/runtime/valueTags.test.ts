import { describe, expect, it } from 'vitest'
import {
    checkReferences,
    createStageCatalog,
    exportText,
    importText,
    playerFormatVersion,
    StoryRuntime,
    unusedNames,
} from '../../src/index'
import { monospaceLayout } from '../monospaceLayout'
import { storyFromText } from './storyFromText'
import { required } from '../../src/shared/required'
import type { PlayableStory } from '../../src/runtime/playableStory'

const STORY = [
    '[decision: Card = ace-spades | queen-hearts]',
    '[decision: Place = park | rooftop]',
    '[set: Card = queen-hearts]',
    '[set: Place = rooftop]',
    '[bg: {Place}]',
    '[enter: card1 {Card} left]',
    'Dealt.',
    '[set: Card = ace-spades]',
    '[card1: {Card}]',
    'Turned.',
]

describe('a picture named by a decision’s value', () => {
    it('is the one named like the value the decision holds as the tag plays, with no branch', () => {
        const story = storyFromText(STORY)
        const card1 = required(story.project.characters.find(character => character.name === 'card1'))

        expect(card1.expressions.map(expression => expression.name)).toEqual(['ace-spades', 'queen-hearts'])
        const expressionName = (runtime: StoryRuntime) =>
            card1.expressions.find(expression => expression.id === runtime.snapshot.stage.characters[0]?.expressionId)?.name
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        expect(expressionName(runtime)).toBe('queen-hearts')
        expect(story.project.backgrounds.find(background => background.id === runtime.snapshot.stage.backgroundId)?.name).toBe('rooftop')
        runtime.next()
        expect(expressionName(runtime)).toBe('ace-spades')
    })

    it('makes the entries of every value, all used, writes back as written, and needs Datajack 2.1', () => {
        const story = storyFromText(STORY)

        expect(story.project.backgrounds.map(background => background.name)).toEqual(['park', 'rooftop'])
        expect(unusedNames(story.project, story.chapters)).toEqual([])
        const written = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(written).toContain('[bg: {Place}]')
        expect(written).toContain('[enter: card1 left {Card}]')
        expect(written).toContain('[card1: {Card}]')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('2.1')
    })

    it('needs a decision, in a tag showing a picture', () => {
        const problems = (lines: string[]) =>
            checkReferences(importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })).map(
                problem => `${problem.code} ${String(problem.subject)}`,
            )

        expect(
            problems(['[counter: Coins = 0]', '[decision: Mood = calm | angry]', '[bg: {Coins}]', '[music: {Mood}]', '[marie: {Mod}]', 'Hi.']),
        ).toEqual(['tagValueNeedsDecision Coins', 'tagValueNotHere music: {Mood}', 'unknownDecision Mod'])
    })
})

describe('a picture named with words joined to a decision’s value', () => {
    const FIGHT = [
        '[decision: Foe = rat | moth]',
        '[set: Foe = moth]',
        '[enter: foe attack-{Foe}-left]',
        'It strikes.',
        '[set: Foe = rat]',
        '[foe: attack-{Foe}-left]',
        'It strikes again.',
        '[bg: lair-{Foe}]',
        'Its lair.',
    ]

    it('shows the picture named with the value the decision holds, the words around it kept, with no branch', () => {
        const story = storyFromText(FIGHT)
        const foe = required(story.project.characters.find(character => character.name === 'foe'))
        const runtime = new StoryRuntime(story)
        const expressionName = () => foe.expressions.find(expression => expression.id === runtime.snapshot.stage.characters[0]?.expressionId)?.name

        expect(foe.expressions.map(expression => expression.name)).toEqual(['attack-rat-left', 'attack-moth-left'])
        expect(story.project.backgrounds.map(background => background.name)).toEqual(['lair-rat', 'lair-moth'])
        runtime.start(0)
        expect(expressionName()).toBe('attack-moth-left')
        runtime.next()
        expect(expressionName()).toBe('attack-rat-left')
        runtime.next()
        expect(story.project.backgrounds.find(background => background.id === runtime.snapshot.stage.backgroundId)?.name).toBe('lair-rat')
    })

    it('makes the entries of every value, all used, writes back as written, and needs Datajack 3.13', () => {
        const story = storyFromText(FIGHT)
        const written = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(unusedNames(story.project, story.chapters)).toEqual([])
        expect(written).toContain('[foe: attack-{Foe}-left]')
        expect(written).toContain('[bg: lair-{Foe}]')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
    })
})

describe('a picture named by the value of a decision only a choice made', () => {
    const backgroundShown = (story: PlayableStory, runtime: StoryRuntime) =>
        story.project.backgrounds.find(background => background.id === runtime.snapshot.stage.backgroundId)?.name

    function choose(runtime: StoryRuntime, optionText: string) {
        const step = runtime.snapshot.step

        if (step.type !== 'choice') {
            throw new Error(`Expected a choice, got ${step.type}`)
        }
        runtime.choose(required(step.choice.options.find(option => option.text === optionText)).id)
    }

    it('takes the values of the choice’s options when the tag comes after the choice', () => {
        const story = storyFromText([
            '[choice: Place]',
            '> Go to the beach = beach',
            '> Go to the forest = forest',
            '[bg: {Place}]',
            '[illustration: {Place}]',
            '[enter: card1 {Place}]',
            'Arrived.',
        ])
        const card1 = required(story.project.characters.find(character => character.name === 'card1'))

        expect([
            story.project.backgrounds.map(background => background.name),
            story.project.illustrations.map(illustration => illustration.name),
            card1.expressions.map(expression => expression.name),
        ]).toEqual([['beach', 'forest'], ['beach', 'forest'], ['beach', 'forest']])
        expect(unusedNames(story.project, story.chapters)).toEqual([])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        choose(runtime, 'Go to the forest')
        expect(backgroundShown(story, runtime)).toBe('forest')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('2.1')
    })

    it('takes the values of every choice on the decision when the tag comes before them, and writes back as written', () => {
        const lines = [
            '[bg: {Place}]',
            'Somewhere.',
            '[choice: Place]',
            '> Go to the beach = beach',
            '> Go to the forest = forest',
            '[choice: Place]',
            '> Go to the forest = forest',
            '> Go down the cave = cave',
            '[bg: {Place}]',
            'Arrived.',
        ]
        const story = storyFromText(lines)

        expect(story.project.backgrounds.map(background => background.name)).toEqual(['beach', 'forest', 'cave'])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        runtime.next()
        choose(runtime, 'Go to the beach')
        choose(runtime, 'Go down the cave')
        expect(backgroundShown(story, runtime)).toBe('cave')
        const written = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(written).toContain('[bg: {Place}]')
        expect(checkReferences(importText(written, { layout: monospaceLayout, locale: 'en' }))).toEqual([])
    })
})

describe('a value drawn at random', () => {
    it('is one of the decision’s values, leaving out those another decision holds, which a value named in braces joins', () => {
        const story = storyFromText([
            '[decision: Drawn = one | two | three | four | five]',
            '[decision multi: Dealt = one | two | three | four | five]',
            '[counter: Round = 0]',
            '[loop]',
            '[if: Round is 6]', '[break]', '[end]',
            '[add: Round]',
            '[set: Drawn = random not in Dealt]',
            'You draw {Drawn}.',
            '[set: Dealt = {Drawn}]',
            '[end]',
            'Done.',
        ])

        for (let game = 0; game < 10; game++) {
            const runtime = new StoryRuntime(story)

            runtime.start(0)
            const drawn: string[] = []

            while (runtime.snapshot.step.type === 'page' && drawn.length < 10) {
                const step = runtime.snapshot.step

                drawn.push(step.page.text)
                runtime.next()
            }
            // Five different cards, then nothing left: the sixth round draws nothing new.
            expect(new Set(drawn.slice(0, 5)).size).toBe(5)
            expect(drawn.at(-1)).toBe('Done.')
        }
        const written = exportText(story.project, story.chapters, { declareDecisions: true })

        expect([written.includes('[set: Drawn = random not in Dealt]'), written.includes('[set: Dealt = {Drawn}]')]).toEqual([true, true])
        expect(playerFormatVersion(story.project, story.chapters)).toBe('2.1')
    })
})

describe('a character showing another’s pictures', () => {
    it('shows the file of the lender’s picture of the same name, the lender naming every picture the borrower does', () => {
        const story = storyFromText([
            '[character: card1 = card]',
            '[decision: Card = ace | queen]',
            '[set: Card = queen]',
            '[enter: card1 {Card}]',
            'Dealt.',
        ])
        const card = required(story.project.characters.find(character => character.name === 'card'))
        const card1 = required(story.project.characters.find(character => character.name === 'card1'))

        expect([card1.picturesFrom, card.expressions.map(expression => expression.name)]).toEqual([card.id, ['ace', 'queen']])
        const queen = required(card.expressions.find(expression => expression.name === 'queen'))
        const withFile = {
            ...story,
            project: {
                ...story.project,
                characters: story.project.characters.map(character =>
                    character.id === card.id
                        ? {
                            ...character,
                            expressions: character.expressions.map(expression =>
                                expression.id === queen.id ? { ...expression, assetId: 'asset-queen' } : expression),
                        }
                        : character),
            },
            assetUrls: new Map([['asset-queen', 'blob:queen']]),
        }
        const runtime = new StoryRuntime(withFile)

        runtime.start(0)
        const shown = required(runtime.snapshot.stage.characters[0])

        expect(createStageCatalog(withFile).expressionUrl(shown.characterId, shown.expressionId)).toBe('blob:queen')
        expect(exportText(story.project, story.chapters, { declareDecisions: true })).toContain('[character: card1 = card]')
    })
})
