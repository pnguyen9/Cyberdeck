import { describe, expect, it } from 'vitest'
import {
    checkReferences,
    exportText,
    findPathTo,
    flattenStoredNodes,
    importText,
    parseSave,
    playerFormatVersion,
    StoryRuntime,
    stateFromSave,
    toSave,
} from '../../src/index'
import { pageWithValues } from '../../src/format/textValues'
import { monospaceLayout } from '../monospaceLayout'
import { storyFromText } from './storyFromText'
import { required } from '../../src/shared/required'

const problemsOf = (lines: string[]) => {
    const imported = importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

    return [...imported.problems, ...checkReferences(imported)].sort((first, second) => first.line - second.line)
        .map(problem => `${String(problem.line)} ${problem.code}${problem.subject === undefined ? '' : ` ${problem.subject}`}`)
}

const shownText = (runtime: StoryRuntime) => {
    const step = runtime.snapshot.step

    return step.type === 'page' ? step.page.text : step.type
}

describe('names the player gives', () => {
    it('stop the story to be asked, then stand wherever the text writes them', () => {
        const story = storyFromText([
            '[ask: Hero = Alex]',
            '— {Hero}: I am {Hero}.',
            '> No, {Hero}.'.replace('> ', ''),
            '[choice: Reply]',
            '> Fine, {Hero} = Fine',
        ])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        expect(runtime.snapshot.step.type).toBe('ask')
        runtime.answer('  Morgan   le   Fay and more  ')
        expect(shownText(runtime)).toBe('I am Morgan le Fa.')
        expect(runtime.withValues(required(story.project.characters[0]).name)).toBe('Morgan le Fa')
        runtime.next()
        expect(shownText(runtime)).toBe('No, Morgan le Fa.')
        runtime.next()
        const step = runtime.snapshot.step

        expect(step.type === 'choice' && step.choice.options.map(option => option.text)).toEqual(['Fine, Morgan le Fa'])
    })

    it('keep their default when the player gives none, and go back with the story', () => {
        const runtime = new StoryRuntime(storyFromText(['[ask: Hero = Alex]', 'Hi {Hero}.']))

        runtime.start(0)
        runtime.answer('   ')
        expect(shownText(runtime)).toBe('Hi Alex.')
        runtime.back()
        expect(runtime.snapshot.step.type).toBe('ask')
        runtime.answer('Sam')
        expect(shownText(runtime)).toBe('Hi Sam.')
    })

    it('move the styles and inline commands of the page with the text', () => {
        const story = storyFromText(['[ask: Hero]', 'Then {Hero} [style: italic]ran[style: none] [wait: 1]away.'])
        const page = required(flattenStoredNodes(required(story.chapters[0]).nodes).find(node => node.type === 'page'))
        const shown = pageWithValues(page, () => 'Jo')

        expect(shown.text).toBe('Then Jo ran away.')
        expect(shown.styles?.map(span => shown.text.slice(span.start, span.end))).toEqual(['ran'])
        expect(shown.inlineCommands.map(command => shown.text.slice(command.offset))).toEqual(['away.'])
    })

    it('are cut into pages as if as long as the longest name allowed', () => {
        // 40 characters a line, 2 lines: with the name as twelve letters, the paragraph needs a second page.
        const text = 'Somebody called {Hero} again, louder this time, from the far end of the street.'

        expect(
            required(importText(`[ask: Hero]\n${text}`, { layout: monospaceLayout, locale: 'en' }).chapters[0]).nodes.filter(
                node => node.type === 'page',
            ),
        ).toHaveLength(2)
    })

    it('are saved by name', () => {
        const story = storyFromText(['[ask: Hero = Alex]', 'Hi {Hero}.'])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        runtime.answer('Sam')
        const save = toSave(story, runtime.exportState(), '2026-10-28T10:00:00.000Z')

        expect(save.names).toEqual({ Hero: 'Sam' })
        expect(parseSave({ ...save, names: { Hero: 3 } })).toBeNull()
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, save, () => 0))
        expect(shownText(resumed)).toBe('Hi Sam.')
    })

    it('are reported when misused', () => {
        expect(problemsOf(['[ask: Two Words]', '[ask: Hero = A name far too long]', 'Hello {Nobody}.'])).toEqual([
            '1 invalidAsk Two Words',
            '2 invalidAsk Hero = A name far too long',
            '3 unknownValue Nobody',
        ])
    })

    it('are passed with their default by the path finder', () => {
        const story = storyFromText(['[ask: Hero]', 'Hi {Hero}.', 'Later.'])
        const later = required(flattenStoredNodes(required(story.chapters[0]).nodes).filter(node => node.type === 'page')[1])

        expect(findPathTo(story, later.id)?.moves).toEqual([])
    })
})

describe('timed choices', () => {
    const TIMED = [
        '[choice: Answer 10s]',
        '> Yes = Yes',
        '> No = No',
        '> … = Silent [timeout]',
        '[if: Answer is Silent]',
        'You said nothing.',
        '[end]',
    ]

    it('keep the option taken when time runs out, which is never shown, and write back as imported', () => {
        const story = storyFromText(TIMED)
        const choice = required(flattenStoredNodes(required(story.chapters[0]).nodes).find(node => node.type === 'choice'))

        expect(choice.timeLimitMs).toBe(10_000)
        expect(choice.options.map(option => option.timeout === true)).toEqual([false, false, true])
        expect(exportText(story.project, story.chapters, { declareDecisions: false })).toContain(
            '[choice: Answer 10s]\n> Yes = Yes\n> No = No\n> … = Silent [timeout]\n',
        )

        const runtime = new StoryRuntime(story)

        runtime.start(0)
        const timeout = required(choice.options.find(option => option.timeout === true))

        runtime.choose(timeout.id)
        expect(shownText(runtime)).toBe('You said nothing.')
    })

    it('offer the option of the timeout as the others, even alone, and let any option be it', () => {
        const alone = new StoryRuntime(
            storyFromText(['[choice: Answer 5s]', '> Yes = Yes [if: Answer is Yes]', '> … = Silent [timeout]', 'After.']),
        )

        alone.start(0)
        expect(shownText(alone)).toBe('choice')
        const yes = storyFromText(['[choice: Answer 5s]', '> Yes. = Accept [timeout]', '> No. = Refuse', 'After.'])
        const runtime = new StoryRuntime(yes)

        runtime.start(0)
        const step = runtime.snapshot.step

        expect(
            step.type === 'choice' ? step.choice.options.map(option => `${option.text}${option.timeout === true ? ' (waited)' : ''}`) : [],
        ).toEqual(['Yes. (waited)', 'No.'])
    })

    it('need exactly one option for the timeout', () => {
        expect(
            problemsOf([
                '[choice: A 5s]',
                '> Yes',
                '[choice: B]',
                '> Yes',
                '> No [timeout]',
                '[choice: C 5s]',
                '> Yes',
                '> No [timeout]',
                '> Maybe [timeout]',
                '[timeout]',
            ]),
        ).toEqual(['1 timedChoiceWithoutTimeout A', '5 timeoutWithoutTime B', '9 severalTimeouts C', '10 timeoutOutsideOption'])
    })

    it('make a game for Datajack 2.0, which offers the option of waiting; names asked for, for 1.3', () => {
        const timed = storyFromText(TIMED)

        expect(playerFormatVersion(timed.project, timed.chapters)).toBe('2.0')
        const named = storyFromText(['[ask: Hero]', 'Hi {Hero}.'])

        expect(playerFormatVersion(named.project, named.chapters)).toBe('1.4')
    })
})

describe('long choices', () => {
    it('are pointed out past eight options, still imported', () => {
        const options = Array.from({ length: 9 }, (_, index) => `> Option ${String(index + 1)}`)
        const imported = importText(['[choice: Where]', ...options, 'After.'].join('\n'), {
            layout: { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length },
            locale: 'en',
        })

        expect(imported.problems.map(problem => `${problem.severity} ${problem.code} ${String(problem.subject)}`)).toEqual([
            'warning manyOptions 9',
        ])
    })

    it('count an answer worded for several cases once, and options always offered each', () => {
        const problemsOf = (options: string[]) => importText(['[counter: Case = 1]', '[choice: Where]', ...options, '> Leave', 'After.'].join('\n'), {
            layout: { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length },
            locale: 'en',
        }).problems.map(problem => `${problem.code} ${String(problem.subject)}`)
        const places = Array.from({ length: 9 }, (_, index) => index + 1)

        expect(problemsOf(places.map(place => `> Door ${String(place)} = Door [if: Case is ${String(place)}]`))).toEqual([])
        expect(problemsOf(places.map(place => `> Door ${String(place)} = Door`))).toEqual(['manyOptions 10'])
    })
})
