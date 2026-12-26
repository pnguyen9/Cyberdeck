import { describe, expect, it } from 'vitest'
import {
    checkReferences,
    exportText,
    importText,
    playerFormatVersion,
    StoryRuntime,
    stateFromSave,
    toSave,
} from '../../src/index'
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

describe('values in the text', () => {
    it('show counters, decisions and names, whatever their case and spacing, and {{ as a brace', () => {
        const runtime = new StoryRuntime(storyFromText([
            '[counter: Hour = 8]',
            '[decision multi: Found = Key | Letter]',
            '[add: Hour 2]',
            '[set: Found = Letter]',
            '[set: Found = Key]',
            'It is {hour} o\'clock; you found {Found}. {{not a value}',
        ]))

        runtime.start(0)
        expect(shownText(runtime)).toBe('It is 10 o\'clock; you found Letter, Key. {not a value}')
    })

    it('show nothing for a decision not decided yet', () => {
        const runtime = new StoryRuntime(
            storyFromText(['[decision: Mood = Calm | Angry]', 'Mood: [{Mood}]'.replace('[', '(').replace(']', ')')]),
        )

        runtime.start(0)
        expect(shownText(runtime)).toBe('Mood: ()')
    })

    it('are reported when they name nothing the story keeps, and a name asked cannot be a counter\'s', () => {
        expect(problemsOf(['[counter: Hour]', '[ask: Hour]', 'At {Hour}, {Nobody} came.'])).toEqual([
            '2 askedNameTaken Hour',
            '3 unknownValue Nobody',
        ])
    })

    it('cut pages as if each value were as long as it may be', () => {
        // A counter's longest text is eight characters here, a name's twelve: the same line fits with the first, not the second.
        const line = 'The clock on the wall said {Hour} and still nobody came to the door at all.'
        const pagesWith = (declaration: string) =>
            required(
                importText(`${declaration}\n${line}`, { layout: monospaceLayout, locale: 'en', possibleValues: new Map([['hour', ['-0000000']]]) })
                    .chapters[0],
            ).nodes.filter(node => node.type === 'page').length

        expect(pagesWith('[counter: Hour]')).toBe(1)
        expect(
            required(importText(`[ask: Hour]\n${line}`, { layout: monospaceLayout, locale: 'en' }).chapters[0]).nodes.filter(
                node => node.type === 'page',
            ),
        ).toHaveLength(2)
    })

    it('keep room for counters of four digits, more only for one that starts longer', () => {
        // On two lines of 40, the text leaves its three values room for four digits each, not for eight.
        const line = 'Level {Level}! Wren has {Wren} and Bryn has {Bryn}, and each blow hits harder now.'
        const pagesWith = (wren: string) =>
            required(importText(
                ['[counter: Level = 1]', `[counter: Wren = ${wren}]`, '[counter: Bryn = 9]', line].join('\n'),
                { layout: monospaceLayout, locale: 'en' },
            ).chapters[0]).nodes.filter(node => node.type === 'page').length

        expect(pagesWith('12')).toBe(1)
        expect(pagesWith('120000000000000')).toBe(2)
    })

    it('make a game for Datajack 1.4, which an older one would show as written', () => {
        const counted = storyFromText(['[counter: Hour]', 'At {Hour}.'])

        expect(playerFormatVersion(counted.project, counted.chapters)).toBe('1.5')
        const named = storyFromText(['[ask: Hero]', 'Hi {Hero}.'])

        expect(playerFormatVersion(named.project, named.chapters)).toBe('1.4')
        // Datajack 1.3 shows a name only written exactly so.
        const spaced = storyFromText(['[ask: Hero]', 'Hi { Hero }.'])

        expect(playerFormatVersion(spaced.project, spaced.chapters)).toBe('1.5')
    })

    it('are never cut in two by a page break', () => {
        const imported = importText(
            ['[counter: Hour count]', `${'word '.repeat(13)}{Hour count} and the rest of the line goes on and on.`].join('\n'),
            { layout: monospaceLayout, locale: 'en' },
        )
        const pages = required(imported.chapters[0]).nodes.flatMap(node => node.type === 'page' ? [node.text] : [])

        expect(pages.length).toBeGreaterThan(1)
        expect(pages.filter(text => text.includes('{Hour') || text.includes('count}'))).toEqual(
            pages.filter(text => text.includes('{Hour count}')),
        )
    })

    it('cut pages for the widest value the text itself declares', () => {
        const imported = importText([
            '[decision: Mood = Calm | Absolutely furious and exhausted]',
            'Yes {Mood} now, said the old clock on the wall there, and more.',
        ].join('\n'), { layout: monospaceLayout, locale: 'en' })

        expect(required(imported.chapters[0]).nodes.filter(node => node.type === 'page')).toHaveLength(2)
    })

    it('keep on a full screen what they showed when each page came', () => {
        const runtime = new StoryRuntime(storyFromText(['[counter: Hour = 1]', '[text: full]', 'At {Hour}.', '[add: Hour 5]', 'Now {Hour}.']))

        runtime.start(0)
        runtime.next()
        expect(runtime.screenfulPages().map(page => page.text)).toEqual(['At 1.', 'Now 6.'])
    })

    it('report a counter or a decision named as a name another chapter asks for', () => {
        const imported = importText(['[counter: Hero]', '[add: Hero]', 'Hi {Hero}.'].join('\n'), { layout: monospaceLayout, locale: 'en' })

        expect(
            checkReferences(imported, { decisions: [], askedNames: ['Hero'] }).map(problem => `${String(problem.line)} ${problem.code}`),
        ).toEqual(['1 nameIsAsked'])
    })
})

describe('chance', () => {
    const DICE = ['[set: Roll = random 1 6]', 'You rolled {Roll}.', '[set: Roll = random 1 6]', 'Then {Roll}.']

    it('draws between the two numbers, and writes back as imported', () => {
        const story = storyFromText(['[counter: Roll]', ...DICE])

        expect(exportText(story.project, story.chapters, { declareDecisions: false })).toContain('[set: Roll = random 1 6]')

        for (let game = 0; game < 30; game++) {
            const runtime = new StoryRuntime(story)

            runtime.start(game)
            const roll = Number(required(/\d+/.exec(shownText(runtime)))[0])

            expect(roll >= 1 && roll <= 6).toBe(true)
        }
    })

    it('draws again what it drew when the player goes back, and a save keeps the draws', () => {
        const story = storyFromText(['[counter: Roll]', ...DICE])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        runtime.next()
        const second = shownText(runtime)

        runtime.back()
        runtime.next()
        expect(shownText(runtime)).toBe(second)

        runtime.back()
        const save = toSave(story, runtime.exportState(), '2026-11-04T10:00:00.000Z')

        expect(save.seed).toBeTypeOf('number')
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, save, () => 0))
        resumed.next()
        expect(shownText(resumed)).toBe(second)
    })

    it('needs two whole numbers, the second at least the first, and only for counters', () => {
        expect(problemsOf(['[counter: Roll]', '[set: Roll = random 6 1]', '[if: Roll is random 1 6]', '[end]'])).toEqual([
            '2 counterNeedsNumber Roll: random 6 1',
            '3 counterNeedsNumber Roll: random 1 6',
        ])
    })

    it('resumes a save without a seed from the seed source given', () => {
        const story = storyFromText(['[counter: Roll]', ...DICE])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        const save = toSave(story, runtime.exportState(), '2026-11-04T10:00:00.000Z')

        delete save.seed
        expect(stateFromSave(story, save, () => 1234).seed).toBe(1234)
    })

    it('leaves no seed in saves of games that never draw', () => {
        const story = storyFromText(['Hello.'])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        expect(toSave(story, runtime.exportState(), '2026-11-04T10:00:00.000Z')).not.toHaveProperty('seed')
    })
})

describe('drawing among what was not drawn yet', () => {
    it('plays each of three in turn before any again, drawing again in a loop until one is new', () => {
        const story = storyFromText([
            '[counter: Pick = 0]',
            '[counter: Visit = 0]',
            '[decision multi: Seen = One | Two | Three]',
            '[loop]',
            '[if: Visit is 6]',
            '[break]',
            '[end]',
            '[add: Visit]',
            '[if: Seen is One and Seen is Two and Seen is Three]',
            '[unset: Seen]',
            '[end]',
            '[loop]',
            '[set: Pick = random 1 3]',
            '[if: Pick is 1 and Seen is not One or Pick is 2 and Seen is not Two or Pick is 3 and Seen is not Three]',
            '[break]',
            '[end]',
            '[end]',
            '[if: Pick is 1]',
            '[set: Seen = One]',
            'One.',
            '[else if: Pick is 2]',
            '[set: Seen = Two]',
            'Two.',
            '[else]',
            '[set: Seen = Three]',
            'Three.',
            '[end]',
            '[end]',
            'The end.',
        ])

        for (let game = 0; game < 20; game++) {
            const runtime = new StoryRuntime(story)

            runtime.start(game)
            const shown: string[] = []

            while (shownText(runtime) !== 'The end.' && shown.length < 10) {
                shown.push(shownText(runtime))
                runtime.next()
            }
            expect(shown).toHaveLength(6)
            expect([new Set(shown.slice(0, 3)).size, new Set(shown.slice(3)).size]).toEqual([3, 3])
        }
    })
})
