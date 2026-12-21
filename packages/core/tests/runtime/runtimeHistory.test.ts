import { describe, expect, it } from 'vitest'
import type { StoredChoice, StoredNode, StoredPage } from '../../src/format/storyFormat'
import type { Frame } from '../../src/runtime/frames'
import type { ChoiceRecord, PlayerStep } from '../../src/runtime/playerSnapshot'
import { RuntimeHistory, type Stop } from '../../src/runtime/runtimeHistory'
import { EMPTY_STAGE } from '../../src/runtime/stageState'
import { required } from '../../src/shared/required'

const pageOf = (id: string, text = id): StoredPage => ({
    type: 'page',
    id,
    kind: 'narration',
    speakerId: null,
    text,
    commandsBefore: [],
    inlineCommands: [],
})

const door: StoredChoice = {
    type: 'choice',
    id: 'door',
    decisionId: 'way',
    options: [
        { id: 'left', text: 'Go left', valueId: 'west', condition: null },
        { id: 'right', text: 'Go right', valueId: 'east', condition: null },
    ],
}

const nodes: StoredNode[] = [pageOf('first'), door, pageOf('second')]

const stopAt = (step: PlayerStep, choices: readonly ChoiceRecord[] = [], frames: Frame[] = [{ nodes, index: 1 }]): Stop => ({
    snapshot: { step, stage: EMPTY_STAGE, decisions: {}, counters: {}, names: {}, seed: 0, choices },
    chapterIndex: 0,
    frames,
})

const pageStop = (id: string, text = id, choices: readonly ChoiceRecord[] = []) => stopAt({ type: 'page', page: pageOf(id, text) }, choices)

describe('RuntimeHistory', () => {
    it('goes back only once a second stop is kept', () => {
        const history = new RuntimeHistory()

        expect(history.canGoBack).toBe(false)
        expect(history.currentStopIndex).toBe(-1)

        history.record(pageStop('first'))
        expect(history.canGoBack).toBe(false)
        expect(history.back()).toBeUndefined()
        expect(history.currentStopIndex).toBe(0)

        history.record(pageStop('second'))
        expect(history.canGoBack).toBe(true)
        expect(history.currentStopIndex).toBe(1)
    })

    it('returns the stop before the current one and forgets the current one', () => {
        const history = new RuntimeHistory()
        const first = pageStop('first')

        history.record(first)
        history.record(pageStop('second'))

        const previous = history.back()

        expect(previous?.snapshot).toBe(first.snapshot)
        expect(previous?.chapterIndex).toBe(0)
        expect(history.currentStopIndex).toBe(0)
        expect(history.canGoBack).toBe(false)
    })

    it('keeps its own copy of the frames, both when recording and when going back', () => {
        const history = new RuntimeHistory()
        const frames: Frame[] = [{ nodes, index: 1 }]

        history.record(stopAt({ type: 'page', page: pageOf('first') }, [], frames))
        history.record(pageStop('second'))
        required(frames[0]).index = 3

        const previous = history.back()

        expect(previous?.frames).toEqual([{ nodes, index: 1 }])
        required(previous?.frames[0]).index = 2

        history.record(pageStop('second'))
        expect(history.back()?.frames).toEqual([{ nodes, index: 1 }])
    })

    it('forgets everything when cleared', () => {
        const history = new RuntimeHistory()

        history.record(pageStop('first'))
        history.record(pageStop('second'))

        history.clear()

        expect(history.canGoBack).toBe(false)
        expect(history.currentStopIndex).toBe(-1)
        expect(history.recordedStage).toBeUndefined()
        expect(history.backlog()).toEqual([])
    })

    it('keeps the last 500 stops, forgetting the oldest', () => {
        const history = new RuntimeHistory()

        for (let pageNumber = 0; pageNumber < 503; pageNumber++) {
            history.record(pageStop(`page${String(pageNumber)}`))
        }

        expect(history.currentStopIndex).toBe(499)
        expect(history.backlog()[0]).toMatchObject({ type: 'page', page: { id: 'page3' }, stopIndex: 0 })
    })

    it('lists past pages and the option picked at each choice, leaving out the current stop and ends', () => {
        const history = new RuntimeHistory()
        const picked = { choiceId: 'door', optionId: 'right' }

        history.record(pageStop('first'))
        history.record(stopAt({ type: 'choice', choice: door }))
        history.record(pageStop('second', 'second', [picked]))
        history.record(stopAt({ type: 'end', endingId: null }, [picked]))
        history.record(pageStop('third', 'third', [picked]))

        expect(history.backlog()).toEqual([
            { type: 'page', page: pageOf('first'), stopIndex: 0 },
            { type: 'choice', choice: door, optionText: 'Go right', isCancel: false, stopIndex: 1 },
            { type: 'page', page: pageOf('second'), stopIndex: 2 },
        ])
    })

    it('leaves out a choice whose option picked is not among those offered', () => {
        const history = new RuntimeHistory()

        history.record(stopAt({ type: 'choice', choice: door }))
        history.record(pageStop('second', 'second', [{ choiceId: 'door', optionId: 'gone' }]))

        expect(history.backlog()).toEqual([])
    })

    it('gives each page kept as it was shown, the latest showing of a page winning', () => {
        const history = new RuntimeHistory()

        history.record(pageStop('first', 'Hello, Ada'))
        history.record(stopAt({ type: 'choice', choice: door }))
        history.record(pageStop('second', 'Bye'))
        history.record(pageStop('first', 'Hello, Grace'))

        expect([...history.shownPages()]).toEqual([
            ['first', pageOf('first', 'Hello, Grace')],
            ['second', pageOf('second', 'Bye')],
        ])
    })

    it('gives the stage the current stop recorded', () => {
        const history = new RuntimeHistory()
        const stage = { ...EMPTY_STAGE, backgroundId: 'street' }

        history.record({ ...pageStop('first'), snapshot: { ...pageStop('first').snapshot, stage } })

        expect(history.recordedStage).toBe(stage)
    })
})
