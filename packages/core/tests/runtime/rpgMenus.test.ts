import { describe, expect, it } from 'vitest'
import {
    cardNamed,
    checkReferences,
    exportText,
    importText,
    parseSave,
    playerFormatVersion,
    stateFromSave,
    StoryRuntime,
    toSave,
    type PlayableStory,
} from '../../src/index'
import { readChoiceHeading } from '../../src/importer/readControl'
import { required } from '../../src/shared/required'
import { monospaceLayout } from '../monospaceLayout'
import { storyFromText } from './storyFromText'

function playedTo(runtime: StoryRuntime, text: string) {
    for (let guard = 0; guard < 50; guard++) {
        const step = runtime.snapshot.step

        if (step.type === 'page' && step.page.text === text) {
            return
        }
        runtime.next()
    }
    throw new Error(`Never reached ${text}`)
}

function problemsOf(lines: string[]) {
    const imported = importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

    return [...imported.problems, ...checkReferences(imported)].map(problem => [problem.severity, problem.code, problem.subject])
}

function saved(story: PlayableStory, runtime: StoryRuntime) {
    return required(parseSave(JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-20T00:00:00.000Z')))))
}

const FIGHT = [
    '[counter: Rat A HP = 6]',
    '[foes: Rat, Rat, Bat]',
    '[gauge: Rat A HP / 6 on Rat A = HP]',
    '[frame: Gilded on Rat B]',
    'Two rats and a bat.',
    '[shake: Rat A]',
    '[flash: red on Rat B]',
    '[Rat: hurt]',
    'Struck.',
    '[foes: remove Rat A]',
    'One rat down.',
    '[choice: Target on foes]',
    '> Rat A',
    '> Rat B',
    '> Bat [if: Rat A HP > 10]',
    '> Back = Back [cancel]',
    'Picked.',
    '[foes: none]',
    'Over.',
]

describe('the foes row', () => {
    const story = storyFromText(FIGHT)
    const characterId = (name: string) => required(story.project.characters.find(character => character.name === name)).id
    const cardNames = (runtime: StoryRuntime) => runtime.snapshot.stage.foes.map(foe => [foe.characterId, foe.letter])

    it('letters a character there more than once, follows its pictures, and loses a foe taken away', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Two rats and a bat.')
        expect(cardNames(runtime)).toEqual([[characterId('Rat'), 'A'], [characterId('Rat'), 'B'], [characterId('Bat'), undefined]])
        expect(runtime.snapshot.stage.layers[`${characterId('Rat')}/B`]?.frame).toBeDefined()
        expect(runtime.gaugesShown().map(gauge => [gauge.characterId, gauge.letter])).toEqual([[characterId('Rat'), 'A']])

        playedTo(runtime, 'Struck.')
        expect(new Set(runtime.snapshot.stage.foes.filter(foe => foe.characterId === characterId('Rat')).map(foe => foe.expressionId)).size).toBe(1)
        playedTo(runtime, 'One rat down.')
        expect(cardNames(runtime)).toEqual([[characterId('Rat'), 'B'], [characterId('Bat'), undefined]])
    })

    it('is kept by saves, lettered cards by their names', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Two rats and a bat.')
        const save = saved(story, runtime)

        expect(save.stage.foes).toEqual([
            { character: 'Rat', expression: 'normal', letter: 'A' },
            { character: 'Rat', expression: 'normal', letter: 'B' },
            { character: 'Bat', expression: 'normal' },
        ])
        expect(Object.keys(save.stage.layers ?? {})).toEqual(['Rat B'])
        expect(save.stage.gauges?.[0]?.on).toBe('Rat A')
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, save, () => 0))
        expect(resumed.snapshot.stage.foes).toEqual(runtime.snapshot.stage.foes)
        expect(resumed.snapshot.stage.layers).toEqual(runtime.snapshot.stage.layers)
        expect(resumed.gaugesShown()[0]?.letter).toBe('A')
        expect(parseSave({ ...save, stage: { ...save.stage, foes: [{ character: 'Rat', expression: 'normal', letter: 'AA' }] } })).toBeNull()
    })

    it('offers on cards only the options naming a card of the row, and the one that cancels', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'One rat down.')
        runtime.next()
        const step = runtime.snapshot.step

        expect(step.type === 'choice' ? step.choice.options.map(option => [option.text, option.cancel]) : []).toEqual([
            ['Rat B', undefined],
            ['Back', true],
        ])
    })

    it('is written back as typed and needs Datajack 3.13', () => {
        const exported = exportText(story.project, story.chapters, { declareDecisions: true })

        for (const line of [
            '[foes: Rat, Rat, Bat]',
            '[gauge: Rat A HP / 6 on Rat A = HP]',
            '[frame: Gilded on Rat B]',
            '[shake: Rat A]',
            '[flash: red on Rat B]',
            '[foes: remove Rat A]',
            '[choice: Target on foes]',
            '> Back = Back [cancel]',
            '[foes: none]',
        ]) {
            expect(exported).toContain(line)
        }
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
    })

    it('names a card by its character, or a lettered foe by its character and letter', () => {
        const characters = [{ id: 'rat', name: 'Rat' }, { id: 'plan', name: 'Plan B' }]

        expect(['Rat', 'Rat A', 'rat a', 'Plan B', 'Bat A'].map(name => cardNamed(characters, name))).toEqual([
            { characterId: 'rat' },
            { characterId: 'rat', letter: 'A' },
            undefined,
            { characterId: 'plan' },
            undefined,
        ])
    })

    it('warns about a foe never brought in, and refuses a row it cannot read', () => {
        expect(problemsOf(['[foes: Rat, Rat]', '[shake: Rat B]', '[shake: Bat A]', '[foes: remove]', 'Text.'])).toEqual([
            ['warning', 'aimedAtNewCharacter', 'Bat A'],
            ['error', 'invalidStageDirective', 'foes'],
        ])
    })
})

describe('a choice on cards and its cancel', () => {
    it('reads `on foes` and `on party` after the decision', () => {
        expect(readChoiceHeading('Target on foes, buttons stay'))
            .toEqual({ decision: 'Target', timeLimitMs: null, below: false, buttonsStay: true, onCards: 'foes' })
        expect(readChoiceHeading('Healed on Party').onCards).toBe('party')
    })

    it('reports a choice on cards with a layout of its own, and a second cancel', () => {
        expect(problemsOf(['[choice: Target below on foes]', '> Rat', '> Back [cancel]', '> Run [cancel]'])).toEqual([
            ['error', 'invalidCardChoice', 'Target below on foes'],
            ['error', 'severalCancels', 'Target'],
        ])
    })

    it('stays a choice on the party, a cancel working on an ordinary choice too', () => {
        const story = storyFromText([
            '[party: Bryn, Ash]',
            '[choice: Action]',
            '> Attack',
            '> Back = Back [cancel]',
            '[choice: Healed on party]',
            '> Ash',
            '> Wren',
            'End.',
        ])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        const action = runtime.snapshot.step

        expect(action.type === 'choice' ? action.choice.options.find(option => option.cancel === true)?.text : null).toBe('Back')
        runtime.choose(action.type === 'choice' ? required(action.choice.options[0]).id : '')
        const healed = runtime.snapshot.step

        expect(healed.type === 'choice' ? healed.choice.options.map(option => option.text) : []).toEqual(['Ash'])
    })
})

const CAMP = [
    '[dungeon: Cellar]',
    '# # # #',
    '# S . #',
    '# # # #',
    '[end]',
    '# Down',
    '[walk: Cellar from S facing east, menu Camp]',
    '# Scene: Camp',
    'You rest.',
]

describe('the camp menu of a walk', () => {
    it('plays its scene, then resumes the walk where the party stands, the log telling nothing of it', () => {
        const story = storyFromText(CAMP)
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        expect(runtime.walk('forward')).toBe('stepped')
        expect(runtime.openWalkMenu()).toBe(true)
        expect(runtime.snapshot.step.type === 'page' ? runtime.snapshot.step.page.text : '').toBe('You rest.')
        runtime.next()
        const { step, dungeons } = runtime.snapshot

        expect(step.type === 'walk' ? dungeons?.[step.dungeon.id]?.square : null).toEqual({ column: 3, row: 2 })
        expect(runtime.backlog().flatMap(entry => entry.type === 'walk' ? [entry.event] : [])).toEqual(['enter'])
    })

    it('does nothing at a walk without one, is written back, and reports a scene missing', () => {
        const story = storyFromText(CAMP)
        const plain = storyFromText([...CAMP.slice(0, 6), '[walk: Cellar from S]'])
        const runtime = new StoryRuntime(plain)

        runtime.start(0)
        expect(runtime.openWalkMenu()).toBe(false)
        expect(exportText(story.project, story.chapters, { declareDecisions: true, allScenes: story.chapters }))
            .toContain('[walk: Cellar from S facing east, menu Camp]')
        expect(problemsOf([...CAMP.slice(0, 6), '[walk: Cellar, menu Rest]'])).toContainEqual(['error', 'unknownScene', 'Rest'])
    })
})
