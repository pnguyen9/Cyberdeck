import { describe, expect, it } from 'vitest'
import { exportText, stateFromSave, StoryRuntime, toSave, type PlayableStory } from '../../src/index'
import { required } from '../../src/shared/required'
import { storyFromText } from './storyFromText'

/** Pages hold two lines of 40 characters: each sentence is a page of its own. */
const LONG = [
    'Someone has scratched a tally into the wall beside the door.',
    'Below it, somebody neater has written: please stop.',
    'The {Count} candles agree, each leaning a little away from it.',
]
const HALL = [
    '[counter: Count = 3]',
    '[dungeon: Hall]',
    '# # # # # #',
    '# S . L T #',
    '# # # # # #',
    '[end]',
    `[at L: "${LONG.join(' ')}", once]`,
    '[at T: "Short."]',
    '# Down',
    '[walk: Hall from S facing east, menu Camp]',
    'Out.',
    '# Scene: Camp',
    `[observe: otherwise "${LONG.join(' ')}"]`,
    'Rested.',
]
const SAID = [LONG[0], LONG[1], 'The 3 candles agree, each leaning a little away from it.']

function started(story: PlayableStory): StoryRuntime {
    const runtime = new StoryRuntime(story)

    runtime.start(0)
    return runtime
}

/** The text of the page shown, or what the walk or the grid shown says, after its type. */
function said({ snapshot: { step } }: StoryRuntime): string {
    return step.type === 'page' ? `page: ${step.page.text}`
        : step.type === 'walk' ? `walk: ${step.line ?? ''}`
            : step.type === 'grid' ? `grid: ${step.grid.caption ?? ''}` : step.type
}

/** What is said from the stop shown on, page after page, until something else than a page. */
function readOn(runtime: StoryRuntime): string[] {
    const read = [said(runtime)]

    while (runtime.snapshot.step.type === 'page') {
        runtime.next()
        read.push(said(runtime))
    }
    return read
}

function resumed(story: PlayableStory, runtime: StoryRuntime): StoryRuntime {
    const save = toSave(story, runtime.exportState(), '2026-12-31T00:00:00.000Z')
    const other = new StoryRuntime(story)

    other.restoreState(stateFromSave(story, save, () => 0))
    return other
}

describe('a line of a dungeon longer than a page', () => {
    it('is read page by page once the step is over, the walk coming back with its last page', () => {
        const runtime = started(storyFromText(HALL))

        runtime.walk('forward', true)
        runtime.walk('forward', true)
        expect([said(runtime), runtime.isArriving]).toEqual(['walk: ', true])
        runtime.arrive()
        expect(runtime.walk('forward')).toBeNull()
        expect(readOn(runtime)).toEqual([`page: ${String(SAID[0])}`, `page: ${String(SAID[1])}`, `walk: ${String(SAID[2])}`])
        expect(runtime.walk('forward', true)).toBe('stepped')
        expect([said(runtime), runtime.isArriving]).toEqual(['walk: Short.', false])
    })

    it('is told whole by the log', () => {
        const runtime = started(storyFromText(HALL))

        runtime.walk('forward')
        runtime.walk('forward')
        readOn(runtime)
        runtime.openWalkMenu()
        expect(runtime.backlog().flatMap(entry => entry.type === 'page' ? [entry.page.text] : [])).toEqual(SAID)
    })

    it('goes back page by page, then to where the party stood', () => {
        const runtime = started(storyFromText(HALL))

        runtime.walk('forward')
        runtime.walk('forward')
        readOn(runtime)
        runtime.back()
        expect(said(runtime)).toBe(`page: ${String(SAID[1])}`)
        runtime.back()
        expect(said(runtime)).toBe(`page: ${String(SAID[0])}`)
        expect(readOn(runtime)).toHaveLength(3)
        runtime.back()
        runtime.back()
        runtime.back()
        expect(said(runtime)).toBe('walk: ')
    })

    it('resumes at the walk a playthrough saved on one of its pages', () => {
        const story = storyFromText(HALL)
        const runtime = started(story)

        runtime.walk('forward')
        runtime.walk('forward')
        const back = resumed(story, runtime)

        expect(said(back)).toBe('walk: ')
        expect(back.walk('forward')).toBe('stepped')
    })

    it('is read page by page when observed, from its first page again after a save', () => {
        const story = storyFromText(HALL)
        const runtime = started(story)

        runtime.openWalkMenu()
        runtime.next()
        expect(readOn(resumed(story, runtime)).slice(0, 4)).toEqual([...SAID.map(text => `page: ${String(text)}`), 'page: Rested.'])
        expect(readOn(runtime).slice(0, 3)).toEqual([...SAID.slice(1).map(text => `page: ${String(text)}`), 'page: Rested.'])
    })

    it('is written back whole', () => {
        const { project, chapters } = storyFromText(HALL)
        const text = exportText(project, chapters, { declareDecisions: true })

        expect(text).toContain(`[at L: "${LONG.join(' ')}", once]`)
        expect(text).toContain(`[observe: otherwise "${LONG.join(' ')}"]`)
    })

    it('is cut narrower during a walk, whose box stands beside the movement buttons', () => {
        const story = storyFromText(HALL, { lineWidth: 200, walkLineWidth: 40, maxLines: 2, measureText: words => words.length })
        const runtime = started(story)

        runtime.walk('forward')
        runtime.walk('forward')
        expect(readOn(runtime)).toHaveLength(3)
        runtime.openWalkMenu()
        expect(said(runtime)).toBe(`page: ${SAID.join(' ')}`)
    })
})

describe('a grid\'s caption longer than a page', () => {
    const GRID = ['[list: Board = empty | empty]', '# Play', '[choice: Cell grid 2 × 1 from Board]', `> ${LONG.slice(0, 2).join(' ')}`, 'Done.']

    it('is read before the grid, which keeps its last page', () => {
        const story = storyFromText(GRID)
        const runtime = started(story)

        expect(readOn(resumed(story, runtime))).toEqual([`page: ${String(SAID[0])}`, `grid: ${String(SAID[1])}`])
        expect(readOn(runtime)).toEqual([`page: ${String(SAID[0])}`, `grid: ${String(SAID[1])}`])
        runtime.pickCell(2)
        expect(said(runtime)).toBe('page: Done.')
        expect(required(runtime.snapshot.counters[required(story.project.counters[0]).id])).toBe(2)
    })
})
