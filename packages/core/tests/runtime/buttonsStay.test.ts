import { describe, expect, it } from 'vitest'
import { exportText, playerFormatVersion, StoryRuntime } from '../../src/index'
import { readChoiceHeading } from '../../src/importer/readControl'
import { storyFromText } from './storyFromText'

/** A turn menu that comes back after a pick, with only staging on the way: a sound, a wait, a shake. */
const TURN = [
    '[decision: Action = Strike | Guard]',
    '[loop]',
    '[choice: Action below, buttons stay]',
    '> Strike = Strike',
    '> Guard = Guard',
    '[sound: hit]',
    '[wait: 0.5]',
    '[bg: dusk]',
    '[shake: light 0.3s]',
    '[if: Action is Guard]',
    '[break]',
    '[end]',
    '[end]',
    'Done.',
]

function startedOn(lines: string[]): StoryRuntime {
    const runtime = new StoryRuntime(storyFromText(lines))

    runtime.start(0)
    runtime.takeCues()
    return runtime
}

function pick(runtime: StoryRuntime, text: string) {
    const step = runtime.snapshot.step

    if (step.type !== 'choice') {
        throw new Error(`No choice shown: ${step.type}`)
    }
    runtime.choose(step.choice.options.find(option => option.text === text)?.id ?? '')
}

describe('buttons that stay', () => {
    it('reads `, buttons stay` after the decision, the time and below', () => {
        expect(readChoiceHeading('Action below, buttons stay')).toEqual({ decision: 'Action', timeLimitMs: null, below: true, buttonsStay: true })
        expect(readChoiceHeading('Action 10s Buttons  Stay')).toEqual({ decision: 'Action', timeLimitMs: 10_000, below: false, buttonsStay: true })
        expect(readChoiceHeading('Action')).toEqual({ decision: 'Action', timeLimitMs: null, below: false })
    })

    it('is kept, written back, and needs Datajack 3.13', () => {
        const story = storyFromText(TURN)
        const choices = story.chapters.flatMap(chapter => chapter.nodes).flatMap(node => node.type === 'loop' ? node.nodes : [node])
            .filter(node => node.type === 'choice')

        expect(choices.map(choice => [choice.below, choice.buttonsStay])).toEqual([[true, true]])
        expect(story.project.decisions.map(decision => decision.name)).toEqual(['Action'])
        expect(exportText(story.project, story.chapters, { declareDecisions: true })).toContain('[choice: Action below, buttons stay]')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
    })

    it('holds back the staging on the way back to the same choice, in parts cut at each wait', () => {
        const runtime = startedOn(TURN)

        pick(runtime, 'Strike')
        expect(runtime.snapshot.step.type).toBe('choice')
        expect(runtime.snapshot.stage.backgroundId).not.toBeNull()
        // Its cues wait for their part.
        expect(runtime.takeCues()).toEqual([])
        const first = runtime.playStagingPart()

        expect(first?.holdMs).toBe(500)
        expect(first?.stage.backgroundId).toBeNull()
        expect(runtime.takeCues().map(cue => cue.type)).toEqual(['sound'])
        const second = runtime.playStagingPart()

        expect(second?.holdMs).toBe(0)
        expect(second?.stage).toBe(runtime.snapshot.stage)
        expect(runtime.takeCues().map(cue => cue.type)).toEqual(['shake'])
        expect(runtime.playStagingPart()).toBeNull()
    })

    it('plays the staging at once on the way to a page, and holds nothing back without the words', () => {
        const runtime = startedOn(TURN)

        pick(runtime, 'Guard')
        expect(runtime.snapshot.step.type).toBe('page')
        expect(runtime.takeCues().map(cue => cue.type)).toEqual(['sound', 'shake'])
        expect(runtime.playStagingPart()).toBeNull()

        const plain = startedOn(TURN.map(line => line.replace(', buttons stay', '')))

        pick(plain, 'Strike')
        expect(plain.snapshot.step.type).toBe('choice')
        expect(plain.takeCues().map(cue => cue.type)).toEqual(['sound', 'shake'])
        expect(plain.playStagingPart()).toBeNull()
    })

    it('holds nothing back when the staging takes no time', () => {
        const runtime = startedOn(TURN.filter(line => !line.startsWith('[wait')))

        pick(runtime, 'Strike')
        expect(runtime.takeCues().map(cue => cue.type)).toEqual(['sound', 'shake'])
        expect(runtime.playStagingPart()).toBeNull()
    })

    it('drops what is held back when going back', () => {
        const runtime = startedOn(TURN)

        pick(runtime, 'Strike')
        runtime.back()
        expect(runtime.playStagingPart()).toBeNull()
    })

    it('holds back the staging on the way back from a choice the pick led straight to, an action then its target', () => {
        const pair = [
            '[decision: Action = Strike | Flee]',
            '[loop]',
            '[choice: Action, buttons stay]',
            '> Strike = Strike',
            '> Flee = Flee',
            '[if: Action is Flee]',
            '[break]',
            '[end]',
            '[choice: Target]',
            '> The rat = Rat',
            '> Back = Back [cancel]',
            '[sound: hit]',
            '[wait: 0.5]',
            '[end]',
            'Done.',
        ]
        const runtime = startedOn(pair)

        pick(runtime, 'Strike')
        pick(runtime, 'The rat')
        expect(runtime.snapshot.step.type).toBe('choice')
        expect(runtime.takeCues()).toEqual([])
        expect(runtime.playStagingPart()?.holdMs).toBe(500)
        expect(runtime.takeCues().map(cue => cue.type)).toEqual(['sound'])

        const plain = startedOn(pair.map(line => line.replace(', buttons stay', '')))

        pick(plain, 'Strike')
        pick(plain, 'The rat')
        expect(plain.takeCues().map(cue => cue.type)).toEqual(['sound'])
        expect(plain.playStagingPart()).toBeNull()
    })
})
