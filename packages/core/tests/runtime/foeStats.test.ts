import { describe, expect, it } from 'vitest'
import {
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
import { required } from '../../src/shared/required'
import { monospaceLayout } from '../monospaceLayout'
import { storyFromText } from './storyFromText'

function playedTo(runtime: StoryRuntime, text: string) {
    for (let guard = 0; guard < 80; guard++) {
        const step = runtime.snapshot.step

        if (step.type === 'page' && step.page.text === text) {
            return
        }
        runtime.next()
    }
    throw new Error(`Never reached ${text}`)
}

function pick(runtime: StoryRuntime, text: string) {
    const step = runtime.snapshot.step

    if (step.type !== 'choice') {
        throw new Error(`No choice to pick ${text} at`)
    }
    runtime.choose(required(step.choice.options.find(option => option.text === text)).id)
}

function optionTexts(runtime: StoryRuntime): string[] {
    const step = runtime.snapshot.step

    return step.type === 'choice' ? step.choice.options.map(option => option.text) : []
}

function problemsOf(lines: string[]) {
    const imported = importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

    return [...imported.problems, ...checkReferences(imported)].map(problem => [problem.severity, problem.code, problem.subject])
}

function saved(story: PlayableStory, runtime: StoryRuntime) {
    return required(parseSave(JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-20T00:00:00.000Z')))))
}

const FIGHT = [
    '[stats: Rat has HP 12, Speed 4]',
    '[stats: Moth has HP 5, Speed 1.50]',
    '[decision: Kind = Rat | Moth]',
    '[foes: Rat, Moth]',
    'A rat with {HP of Rat} HP.',
    '[set: Kind = Rat]',
    '[foes: add {Kind}]',
    'Two rats.',
    '[loop]',
    '[choice: Aim on foes]',
    '> Run = Run [cancel]',
    '[if: Aim is Run]',
    '[break]',
    '[end]',
    '[add: HP of {Aim} -7]',
    '[flash: red on {Aim}]',
    '[gauge: HP of {Aim} / 12 on {Aim}]',
    'Hit {Aim}: {HP of Rat A} and {HP of Rat B} left.',
    '[if: HP of {Aim} <= 0]',
    '[foes: remove {Aim}]',
    '[end]',
    '[if: no foes are left]',
    '[break]',
    '[end]',
    '[end]',
    'Over.',
]

describe('stats of foes', () => {
    const story = storyFromText(FIGHT)
    const rat = required(story.project.characters.find(character => character.name === 'Rat')).id

    it('gives each card its own counters, starting at its stats, a lone card keeping its own as it takes a letter', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'A rat with 12 HP.')
        playedTo(runtime, 'Two rats.')
        expect(runtime.snapshot.stage.foes.map(foe => foe.letter)).toEqual(['A', undefined, 'B'])
        expect(optionTexts(runtime)).toEqual([])
        runtime.next()
        expect(optionTexts(runtime)).toEqual(['Rat A', 'Moth', 'Rat B', 'Run'])
    })

    it('aims a counter, an effect, a gauge and a removal at the card picked, and ends when no foe is left', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Two rats.')
        runtime.next()
        pick(runtime, 'Rat B')
        playedTo(runtime, 'Hit Rat B: 12 and 5 left.')
        expect(runtime.gaugesShown().map(gauge => [gauge.characterId, gauge.letter, gauge.share])).toEqual([[rat, 'B', 5 / 12]])
        runtime.next()
        pick(runtime, 'Rat B')
        playedTo(runtime, 'Hit Rat B: 12 and -2 left.')
        runtime.next()
        expect(optionTexts(runtime)).toEqual(['Rat A', 'Moth', 'Run'])
        pick(runtime, 'Moth')
        playedTo(runtime, 'Hit Moth: 12 and -2 left.')
        runtime.next()
        pick(runtime, 'Rat A')
        runtime.next()
        pick(runtime, 'Rat A')
        playedTo(runtime, 'Over.')
        expect(runtime.snapshot.stage.foes).toEqual([])
    })

    it('is kept by saves with the bars on the cards, filled out of a number or of a counter, a card\'s included', () => {
        const story = storyFromText([
            '[stats: Rat has HP 12, Top 12]',
            '[counter: Best = 12]',
            '[foes: Rat, Rat]',
            '[gauge: HP of Rat A / {Best} numbers on Rat A = HP]',
            '[gauge: HP of Rat B / 12 numbers on Rat B = HP]',
            '[gauge: Best / {Top of Rat A} numbers]',
            '[add: HP of Rat B -5]',
            'Squeak.',
        ])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Squeak.')
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, saved(story, runtime), () => 0))
        expect(runtime.gaugesShown().map(gauge => [gauge.letter, gauge.numbers?.held])).toEqual([['A', '12'], ['B', '7'], [null, '12']])
        expect(resumed.gaugesShown()).toEqual(runtime.gaugesShown())
    })

    it('is kept by saves, the cards counters by their names', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Two rats.')
        runtime.next()
        pick(runtime, 'Rat B')
        playedTo(runtime, 'Hit Rat B: 12 and 5 left.')
        const save = saved(story, runtime)

        expect(save.counters).toEqual({ 'HP of Rat B': 5 })
        expect(save.decisions.Aim).toEqual(['Rat B'])
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, save, () => 0))
        expect(resumed.snapshot.counters).toEqual(runtime.snapshot.counters)
        expect(resumed.snapshot.decisions).toEqual(runtime.snapshot.decisions)
    })

    it('writes the stats and the values naming cards back as the story wrote them', () => {
        const text = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(text).toContain('[stats: Rat has HP 12, Speed 4]')
        expect(text).toContain('[stats: Moth has HP 5, Speed 1.50]')
        expect(text).toContain('[foes: add {Kind}]')
        expect(text).toContain('[add: HP of {Aim} -7]')
        expect(text).toContain('[flash: red on {Aim}]')
        expect(text).toContain('[foes: remove {Aim}]')
        expect(text).toContain('[if: no foes are left]')
        expect(text).toContain('[gauge: HP of {Aim} / 12 on {Aim}]')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.14')
    })

    it('reads how large a kind of foe is drawn, last, and writes it back', () => {
        const sized = storyFromText([
            '[stats: Queen has HP 60, drawn twice as large]',
            '[stats: Rat has HP 12, drawn 1.5 times as large]',
            '[foes: Queen, Rat]',
            'Two.',
        ])
        const text = exportText(sized.project, sized.chapters, { declareDecisions: true })

        expect(sized.project.foeStats?.map(stats => stats.size)).toEqual([2, 1.5])
        expect(text).toContain('[stats: Queen has HP 60, drawn twice as large]')
        expect(text).toContain('[stats: Rat has HP 12, drawn 1.5 times as large]')
        const usual = storyFromText(['[stats: Rat has HP 12, drawn 1 times as large]', '[foes: Rat]', 'One.'])

        expect(usual.project.foeStats?.[0]?.size).toBeUndefined()
        expect(problemsOf(['[stats: Rat has HP 12, drawn 5 times as large]', 'Text.']))
            .toEqual([['error', 'invalidStats', 'Rat has HP 12, drawn 5 times as large']])
        expect(problemsOf(['[stats: Rat has drawn twice as large, HP 12]', 'Text.']))
            .toEqual([['error', 'invalidStats', 'Rat has drawn twice as large, HP 12']])
    })

    it('reports stats it cannot read, and a counter of a card whose character has no such stat', () => {
        expect(problemsOf(['[stats: Rat has HP]', 'Text.'])).toEqual([['error', 'invalidStats', 'Rat has HP']])
        expect(problemsOf(['[stats: Rat has HP 12, HP 3]', 'Text.'])).toEqual([['error', 'invalidStats', 'Rat has HP 12, HP 3']])
        expect(problemsOf(['[stats: Rat has HP 12]', '[if: Mana of Rat A > 0]', 'Text.', '[end]'])).toEqual([['error', 'unknownCounter', 'Mana of Rat A']])
        expect(problemsOf(['[stats: Rat has HP 12]', '[if: HP of Rat A > 0]', 'Text {HP of Rat B}.', '[end]'])).toEqual([])
        expect(problemsOf(['[foes: Rat]', '[flash: red on {Aim}]', 'Text.'])).toEqual([['error', 'unknownDecision', 'Aim']])
    })

    it('reads the guide example of a fight against several foes', () => {
        expect(problemsOf([
            '[stats: Rat has HP 12, Speed 4]',
            '[stats: Moth has HP 5, Speed 6]',
            '[decision: Kind = Rat | Moth]',
            '[counter: Damage = 4]',
            '[foes: none]',
            '[set: Kind = random]',
            '[foes: add {Kind}]',
            '[loop]',
            '[choice: Aim on foes]',
            '> Other move = Back [cancel]',
            '[if: Aim is Back]',
            '[break]',
            '[end]',
            '[add: HP of {Aim} -{Damage}]',
            '[flash: red on {Aim}]',
            '— Bryn: Take that, {Aim}!',
            '[if: HP of {Aim} <= 0]',
            '[foes: remove {Aim}]',
            '[end]',
            '[if: no foes are left]',
            '[break]',
            '[end]',
            '[end]',
        ])).toEqual([])
    })
})
