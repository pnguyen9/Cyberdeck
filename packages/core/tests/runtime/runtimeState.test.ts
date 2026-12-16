import { describe, expect, it } from 'vitest'
import type { ChapterDocument, StoredNode, StoredPage } from '../../src/format/storyFormat'
import type { PlayerSnapshot } from '../../src/runtime/playerSnapshot'
import { resumedSnapshot, resumePointOf, runtimeStateOf, type RuntimeState } from '../../src/runtime/runtimeState'
import { EMPTY_STAGE } from '../../src/runtime/stageState'

const DATE = '2026-01-01T00:00:00.000Z'

function page(id: string): StoredPage {
    return { type: 'page', id, kind: 'narration', speakerId: null, text: id, commandsBefore: [], inlineCommands: [] }
}

function chapter(id: string, nodes: StoredNode[]): ChapterDocument {
    return { formatVersion: '3.7', id, title: null, nodes, createdAt: DATE, updatedAt: DATE }
}

const SCENE = chapter('scene', [page('in-scene')])
const FIRST = chapter('first', [page('opening'), { type: 'play', id: 'play', sceneId: 'scene' }, page('after')])
const SECOND = chapter('second', [page('later')])
const SCENES = new Map([['scene', SCENE]])

const SNAPSHOT: PlayerSnapshot = {
    step: { type: 'page', page: page('in-scene') },
    stage: { ...EMPTY_STAGE, textMode: 'full', screenfulPageIds: ['opening', 'in-scene'] },
    decisions: { mood: ['calm'] },
    counters: { trust: 2 },
    names: {},
    seed: 7,
    choices: [],
}

describe('runtimeStateOf', () => {
    it('tells the page shown, with the plays it was reached through', () => {
        const frames = [{ nodes: FIRST.nodes, index: 2, playId: 'play' }, { nodes: SCENE.nodes, index: 1 }]

        expect(runtimeStateOf(SNAPSHOT, FIRST, frames)).toEqual({
            page: { chapterId: 'first', nodeId: 'in-scene', playedFrom: ['play'] },
            decisions: { mood: ['calm'] },
            counters: { trust: 2 },
            names: {},
            seed: 7,
            stage: SNAPSHOT.stage,
            choices: [],
        })
    })

    it('has no page at the end of the story, or outside any chapter', () => {
        expect(runtimeStateOf({ ...SNAPSHOT, step: { type: 'end', endingId: null } }, FIRST, []).page).toBeNull()
        expect(runtimeStateOf(SNAPSHOT, undefined, []).page).toBeNull()
    })
})

describe('resumePointOf', () => {
    const chapters = [FIRST, SECOND]

    it('finds the page itself, through the plays it was reached by', () => {
        const point = resumePointOf({ chapterId: 'first', nodeId: 'in-scene', playedFrom: ['play'] }, chapters, SCENES)

        expect(point.outcome).toBe('exact')
        expect(point.chapterIndex).toBe(0)
        expect(point.frames.map(frame => frame.index)).toEqual([2, 0])
    })

    it('finds a page moved to another chapter', () => {
        expect(resumePointOf({ chapterId: 'first', nodeId: 'later' }, chapters, SCENES)).toMatchObject({ outcome: 'exact', chapterIndex: 1 })
    })

    it('resumes at the start of the chapter when its page is gone', () => {
        expect(resumePointOf({ chapterId: 'second', nodeId: 'gone' }, chapters, SCENES)).toEqual({
            outcome: 'chapterStart',
            chapterIndex: 1,
            frames: [{ nodes: SECOND.nodes, index: 0 }],
        })
    })

    it('resumes at the start of the story when the chapter is gone too, or nothing was shown', () => {
        const atStart = { outcome: 'storyStart', chapterIndex: -1, frames: [] }

        expect(resumePointOf({ chapterId: 'gone', nodeId: 'gone' }, chapters, SCENES)).toEqual(atStart)
        expect(resumePointOf(null, chapters, SCENES)).toEqual(atStart)
    })
})

describe('resumedSnapshot', () => {
    const state: RuntimeState = runtimeStateOf(SNAPSHOT, FIRST, [{ nodes: FIRST.nodes, index: 2, playId: 'play' }, { nodes: SCENE.nodes, index: 1 }])

    it('keeps what was held, and takes the page about to be shown again off its screen of full-screen text', () => {
        const point = resumePointOf(state.page, [FIRST], SCENES)
        const snapshot = resumedSnapshot(state, point)

        expect(snapshot.step).toEqual({ type: 'end', endingId: null })
        expect(snapshot.stage.screenfulPageIds).toEqual(['opening'])
        expect(snapshot.decisions).toEqual({ mood: ['calm'] })
        expect(snapshot.seed).toBe(7)
    })

    it('keeps the stage as saved at the start of the chapter, and empties it at the start of the story', () => {
        expect(resumedSnapshot(state, { outcome: 'chapterStart', chapterIndex: 0, frames: [{ nodes: FIRST.nodes, index: 0 }] }).stage).toBe(state.stage)
        expect(resumedSnapshot(state, { outcome: 'storyStart', chapterIndex: -1, frames: [] }).stage).toBe(EMPTY_STAGE)
    })
})
