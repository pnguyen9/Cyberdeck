import { describe, expect, it } from 'vitest'
import { checkReferences, exportText, importText, parseSave, stateFromSave, StoryRuntime, toSave, type PlayableStory } from '../../src/index'
import { describeCopy } from '../../src/storyboard/describeNodes'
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

function problemsOf(lines: string[]) {
    const imported = importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

    return [...imported.problems, ...checkReferences(imported)].map(problem => [problem.severity, problem.code, problem.subject, problem.suggestion])
}

function saved(story: PlayableStory, runtime: StoryRuntime) {
    return required(parseSave(JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-20T00:00:00.000Z')))))
}

const MARKED = [
    '[stats: Rat has HP 12]',
    '[decision: First foe = nobody]',
    '[foes: Rat, Rat]',
    'Two rats.',
    '[choice: Aim on foes]',
    '> Run = Run [cancel]',
    '[set: First foe = {Aim}]',
    '[set: Marked = {First foe}]',
    '[choice: Aim on foes]',
    '> Run = Run [cancel]',
    '[add: HP of {First foe} -5]',
    'First {First foe}, marked {Marked}, aimed {Aim}: {HP of Rat A} and {HP of Rat B} left.',
]

describe('a card picked copied into another decision', () => {
    const story = storyFromText([
        '[decision: Marked = nobody]',
        ...MARKED,
    ])

    it('keeps the card when another pick replaces the first, along a chain of copies', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Two rats.')
        runtime.next()
        pick(runtime, 'Rat B')
        pick(runtime, 'Rat A')
        playedTo(runtime, 'First Rat B, marked Rat B, aimed Rat A: 12 and 7 left.')
    })

    it('is kept by saves under the card name', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Two rats.')
        runtime.next()
        pick(runtime, 'Rat B')
        pick(runtime, 'Rat A')
        const save = saved(story, runtime)

        expect(save.decisions['First foe']).toEqual(['Rat B'])
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, save, () => 0))
        expect(resumed.snapshot.decisions).toEqual(runtime.snapshot.decisions)
    })

    it('writes the copy back as it was written, in the text and on the storyboard', () => {
        const text = exportText(story.project, story.chapters, { declareDecisions: true })
        const copy = required(story.chapters.flatMap(chapter => chapter.nodes).flatMap(node => node.type === 'copy' ? [node] : [])[0])

        expect(text).toContain('[set: First foe = {Aim}]')
        expect(describeCopy(copy, story.project)).toBe('First foe = {Aim}')
    })

    it('reports a card copied into a counter or a place of a list, which cannot keep it', () => {
        expect(problemsOf([...MARKED.slice(0, -1), '[decision: Marked = nobody]', '[counter: Hits = 0]', '[list: Board = 3 × none]',
            '[set: Hits = {First foe}]', '[set: Board 2 = {Aim}]', 'Text.'])).toEqual([
            ['error', 'cardNeedsDecision', 'Hits', 'First foe'],
            ['error', 'cardNeedsDecision', 'Board 2', 'Aim'],
        ])
        expect(problemsOf(['[decision: Marked = nobody]', ...MARKED])).toEqual([])
    })
})

describe('a condition on the card a decision holds', () => {
    const story = storyFromText([
        '[stats: Rat has HP 12]',
        '[stats: Moth has HP 18]',
        '[decision: Aim = Rat | Rat A | Rat B | Moth | Run]',
        '[decision: Marked = Rat | Rat A | Rat B | Moth]',
        '[foes: Rat, Moth, Rat]',
        'Three foes.',
        '[loop]',
        '[choice: Aim on foes]',
        '> Run = Run [cancel]',
        '[set: Marked = {Aim}]',
        '[if: Marked is Rat A or Marked is Rat B]',
        'A rat: {Marked}.',
        '[else if: Aim is Moth and Marked is not Rat B]',
        'The moth.',
        '[end]',
        '[foes: remove {Aim}]',
        '[if: no foes are left]',
        '[break]',
        '[end]',
        '[end]',
        'Done.',
    ])

    it('holds for the value named like the card picked, as the decision holds it or a copy of it', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Three foes.')
        runtime.next()
        pick(runtime, 'Moth')
        playedTo(runtime, 'The moth.')
        runtime.next()
        pick(runtime, 'Rat B')
        playedTo(runtime, 'A rat: Rat B.')
        runtime.next()
        pick(runtime, 'Rat A')
        playedTo(runtime, 'A rat: Rat A.')
    })
})
