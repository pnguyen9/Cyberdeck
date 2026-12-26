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
import { storyFromText } from '../runtime/storyFromText'

/**
 * A corridor: a carving at C seen only when observed, once, and a line at L said only when observed. The Menu button's
 * Camp observes, then rests.
 *
 *   column 1 2 3 4 5
 *   row 2  # S C L #
 */
const CORRIDOR = [
    '[dungeon: Corridor]',
    '# # # # #',
    '# S C L #',
    '# # # # #',
    '[end]',
    '[at C: play Carving when observed, once]',
    '[at L: "Wax runs down the wall." when observed]',
    '# Down',
    '[walk: Corridor from S facing east, menu Camp]',
    '# Scene: Carving',
    'Old words are carved in the stone.',
    '# Scene: Camp',
    '[observe: otherwise "Nothing here."]',
    'You rest a moment.',
]

const importLines = (lines: readonly string[]) => importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

/** Each error about reading a mark or an observation, as `line code subject`. */
const problemsOf = (lines: readonly string[]) => {
    const result = importLines(lines)

    return [...result.problems, ...checkReferences(result)]
        .filter(problem => problem.severity === 'error')
        .map(problem => `${String(problem.line)} ${problem.code} ${problem.subject ?? ''}`.trim())
}

function walking(story: PlayableStory = storyFromText(CORRIDOR)): StoryRuntime {
    const runtime = new StoryRuntime(story)

    runtime.start(0)
    return runtime
}

/** What the player sees: a page's text, or the walk's square and the line it says. */
function shown(runtime: StoryRuntime): string {
    const step = runtime.snapshot.step

    if (step.type === 'page') {
        return step.page.text
    }
    const square = step.type === 'walk' ? runtime.snapshot.dungeons?.[step.dungeon.id]?.square : undefined

    return step.type === 'walk' ? `walk ${String(square?.column)},${String(square?.row)}${step.line === undefined ? '' : ` "${step.line}"`}` : step.type
}

/** Opens the walk's menu, and reads every page of it up to the walk. */
function camp(runtime: StoryRuntime): string[] {
    const seen: string[] = []

    runtime.openWalkMenu()

    while (runtime.snapshot.step.type === 'page') {
        seen.push(shown(runtime))
        runtime.next()
    }
    return [...seen, shown(runtime)]
}

describe('marks played only when observed', () => {
    it('reads `when observed` after a scene or a line, and `[observe]` with or without the line said otherwise', () => {
        const dungeon = required(importLines(CORRIDOR).dungeons?.[0])

        expect(dungeon.marks.map(mark => [mark.letter, mark.observed])).toEqual([['C', true], ['L', true]])
        expect(problemsOf(CORRIDOR)).toEqual([])
        expect(problemsOf([...CORRIDOR.slice(0, 5), '[at C: play Carving, when observed]', '[observe]', ...CORRIDOR.slice(9, 11)])).toEqual([])
    })

    it('refuses `when observed` with nothing it plays, or on a door, and an `[observe]` that does not read', () => {
        expect(problemsOf([...CORRIDOR.slice(0, 5), '[at C: when observed, named The hall]'])).toEqual(['6 invalidMark C: when observed, named The hall'])
        expect(problemsOf([...CORRIDOR.slice(0, 5), '[at C: door, play Carving when observed]', '# Scene: Carving', 'Words.']))
            .toEqual(['6 invalidMark C: door, play Carving when observed'])
        expect(problemsOf(['[observe: Nothing here]', 'Hello.'])).toEqual(['1 invalidObserve Nothing here'])
    })

    it('plays nothing on arrival, and plays the scene or says the line when the party observes its square', () => {
        const runtime = walking()

        runtime.walk('forward')
        expect(shown(runtime)).toBe('walk 3,2')
        expect(camp(runtime)).toEqual(['Old words are carved in the stone.', 'You rest a moment.', 'walk 3,2'])
        // Once: observed again, there is nothing more to see.
        expect(camp(runtime)).toEqual(['Nothing here.', 'You rest a moment.', 'walk 3,2'])
        runtime.walk('forward')
        expect(shown(runtime)).toBe('walk 4,2')
        expect(camp(runtime)).toEqual(['Wax runs down the wall.', 'You rest a moment.', 'walk 4,2'])
        expect(camp(runtime)).toEqual(['Wax runs down the wall.', 'You rest a moment.', 'walk 4,2'])
        runtime.walk('back')
        expect(shown(runtime)).toBe('walk 3,2')
    })

    it('goes back to the menu\'s pages, the observed line\'s among them, a value changed by hand at the walk kept until then', () => {
        const story = storyFromText(['[counter: Candle = 3]', ...CORRIDOR])
        const runtime = walking(story)

        runtime.walk('forward')
        runtime.walk('forward')
        expect(camp(runtime)).toEqual(['Wax runs down the wall.', 'You rest a moment.', 'walk 4,2'])
        runtime.walk('turnLeft')
        runtime.back()
        expect(shown(runtime)).toBe('walk 4,2')
        runtime.back()
        expect(shown(runtime)).toBe('You rest a moment.')
        runtime.back()
        expect(shown(runtime)).toBe('Wax runs down the wall.')
        runtime.next()
        runtime.next()
        const candle = required(story.project.counters.find(counter => counter.name === 'Candle'))

        runtime.change({ type: 'counter', counterId: candle.id, units: 1 })
        expect(runtime.snapshot.counters[candle.id]).toBe(1)
        runtime.back()
        expect(shown(runtime)).toBe('You rest a moment.')
    })

    it('says each square\'s line on a page of its own, so that reading one leaves the other unread', () => {
        const runtime = walking()
        const pageId = () => runtime.snapshot.step.type === 'page' ? runtime.snapshot.step.page.id : null
        const observedId = () => {
            runtime.openWalkMenu()
            const id = pageId()

            camp(runtime)
            return id
        }
        const atStart = observedId()

        runtime.walk('forward')
        runtime.walk('forward')
        const atWax = observedId()

        expect(atStart).not.toBeNull()
        expect(atWax).not.toBeNull()
        expect(atWax).not.toBe(atStart)
        expect(observedId()).toBe(atWax)
    })

    it('says a once line again when a save made on its page resumes, then nothing more there', () => {
        const story = storyFromText(CORRIDOR.map(line => line.endsWith('when observed]') ? line.replace(']', ', once]') : line))
        const runtime = walking(story)

        runtime.walk('forward')
        runtime.walk('forward')
        runtime.openWalkMenu()
        expect(shown(runtime)).toBe('Wax runs down the wall.')
        const save = required(parseSave(JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-20T10:00:00.000Z')))))

        expect(save.dungeons?.Corridor?.said).toBe('Wax runs down the wall.')
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, save, () => 0))
        expect(shown(resumed)).toBe('Wax runs down the wall.')
        resumed.next()
        expect(shown(resumed)).toBe('You rest a moment.')
        resumed.next()
        expect(camp(resumed)).toEqual(['Nothing here.', 'You rest a moment.', 'walk 4,2'])
    })

    it('says the line at once from a camp menu\'s option, then offers the menu again, the walk resuming where the party stood', () => {
        const withMenu = [
            ...CORRIDOR.slice(0, CORRIDOR.indexOf('# Scene: Camp') + 1),
            'You rest a moment.',
            '[loop]',
            '[choice: Camp menu]',
            '> Look around = Look',
            '> Close = Close [cancel]',
            '[if: Camp menu is Look]',
            '[observe: otherwise "Nothing here."]',
            '[else]',
            '[break]',
            '[end]',
            '[end]',
        ]
        const runtime = walking(storyFromText(withMenu))
        const pick = (text: string) => {
            const { step } = runtime.snapshot

            runtime.choose(required(step.type === 'choice' ? step.choice.options.find(option => option.text === text) : undefined).id)
        }
        const lookAround = () => {
            runtime.openWalkMenu()
            runtime.next()
            pick('Look around')
            const said = shown(runtime)

            runtime.next()
            const after = runtime.snapshot.step.type

            pick('Close')
            return [said, after, shown(runtime)]
        }

        expect(lookAround()).toEqual(['Nothing here.', 'choice', 'walk 2,2'])
        runtime.walk('forward')
        runtime.walk('forward')
        expect(lookAround()).toEqual(['Wax runs down the wall.', 'choice', 'walk 4,2'])
    })

    it('does nothing outside a walk', () => {
        const runtime = walking(storyFromText(['[observe: otherwise "Nothing here."]', 'Hello.']))

        expect(shown(runtime)).toBe('Hello.')
    })

    it('writes the marks and `[observe]` back as written, and needs Datajack 3.13', () => {
        const story = storyFromText(CORRIDOR)
        const written = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(written).toContain('[at C: play Carving when observed, once]')
        expect(written).toContain('[at L: "Wax runs down the wall." when observed]')
        expect(written).toContain('[observe: otherwise "Nothing here."]')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
    })
})

describe('marks played also when observed', () => {
    const lines = CORRIDOR.map(line => line.startsWith('[at C') ? '[at C: play Carving, once, also when observed]'
        : line.startsWith('[at L') ? '[at L: "Wax runs down the wall.", only if Rested is 1, also when observed]' : line)
    const story = () => storyFromText(['[counter: Rested = 0]', ...lines])

    it('plays on arrival as once and only if tell, and each time its square is observed whatever they tell', () => {
        const runtime = walking(story())

        runtime.walk('forward')
        expect(shown(runtime)).toBe('Old words are carved in the stone.')
        runtime.next()
        expect(camp(runtime)).toEqual(['Old words are carved in the stone.', 'You rest a moment.', 'walk 3,2'])
        expect(camp(runtime)).toEqual(['Old words are carved in the stone.', 'You rest a moment.', 'walk 3,2'])
        runtime.walk('forward')
        expect(shown(runtime)).toBe('walk 4,2')
        expect(camp(runtime)).toEqual(['Wax runs down the wall.', 'You rest a moment.', 'walk 4,2'])
        runtime.walk('back')
        expect(shown(runtime)).toBe('walk 3,2')
    })

    it('resumes a save made in the scene observed', () => {
        const played = story()
        const runtime = walking(played)

        runtime.walk('forward')
        runtime.next()
        runtime.openWalkMenu()
        expect(shown(runtime)).toBe('Old words are carved in the stone.')
        const save = required(parseSave(JSON.parse(JSON.stringify(toSave(played, runtime.exportState(), '2026-12-26T10:00:00.000Z')))))
        const resumed = new StoryRuntime(played)

        resumed.restoreState(stateFromSave(played, save, () => 0))
        expect(shown(resumed)).toBe('Old words are carved in the stone.')
        resumed.next()
        expect(shown(resumed)).toBe('You rest a moment.')
    })

    it('reads with or without a comma, and refuses it on a door, with nothing to play, or beside `when observed`', () => {
        const withMark = (sentence: string) => problemsOf([...CORRIDOR.slice(0, 5), `[at C: ${sentence}]`, '# Scene: Carving', 'Words.'])

        expect(withMark('play Carving also when observed')).toEqual([])
        expect(withMark('play Carving, once also when observed')).toEqual([])
        expect(withMark('show Crate, also when observed')).toEqual(['6 invalidMark C: show Crate, also when observed'])
        expect(withMark('door, play Carving, also when observed')).toEqual(['6 invalidMark C: door, play Carving, also when observed'])
        expect(withMark('play Carving, when observed, also when observed')).toEqual(['6 invalidMark C: play Carving, when observed, also when observed'])
    })

    it('is left out with the line in a language the line is not written in, so that the text imports back', () => {
        const { project, chapters } = storyFromText(CORRIDOR.map(line =>
            line.startsWith('[at L') ? '[at L: shown on the map, "Wax runs down the wall.", once, also when observed]' : line))
        const french = exportText(project, chapters, { declareDecisions: true, language: 'fr' })

        expect(french).toContain('[at L: shown on the map]')
        expect(problemsOf(french.split('\n')).filter(problem => problem.includes('invalidMark'))).toEqual([])
    })

    it('is written back as written, and needs Datajack 3.18', () => {
        const { project, chapters } = story()

        expect(exportText(project, chapters, { declareDecisions: true })).toContain('[at C: play Carving, once, also when observed]')
        expect(playerFormatVersion(project, chapters)).toBe('3.18')
    })
})
