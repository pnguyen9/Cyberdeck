import type { ChapterDocument, StoredDungeon } from '../format/storyFormat'
import type { DungeonStates } from './dungeonWalk'
import { framesAlong, type Frame } from './frames'
import { nodeIdOfPage } from './observedPages'
import {
    nodeIdOf,
    type ChoiceRecord,
    type CounterState,
    type DecisionState,
    type ListState,
    type NameState,
    type PlayerSnapshot,
} from './playerSnapshot'
import { EMPTY_STAGE, type StageState } from './stageState'

/** Where a playthrough stands, enough to resume it: what saves are made of. */
export interface RuntimeState {
    /**
     * The page or choice shown. Null at the end of the story. Inside a scene, `playedFrom` holds the
     * plays it was reached through, outermost first. The first one is in the chapter, and tells where
     * to go back to.
     */
    page: { chapterId: string; nodeId: string; playedFrom?: string[] } | null
    decisions: DecisionState
    counters: CounterState
    names: NameState
    /** Where the draws of `random` stand, so that a save resumed draws what it would have drawn. */
    seed: number
    stage: StageState
    choices: readonly ChoiceRecord[]
    lists?: ListState
    dungeons?: DungeonStates
}

/** How closely a restored state matches what was saved, when the story changed in between. */
export type RestoreOutcome = 'exact' | 'chapterStart' | 'storyStart'

/** Where a restored playthrough goes on from: the chapter, by its place in the story, and the frames in it. */
export interface ResumePoint {
    outcome: RestoreOutcome
    chapterIndex: number
    frames: Frame[]
}

/** The state a playthrough stands in, at the snapshot's step, in the chapter and frames given. */
export function runtimeStateOf(snapshot: PlayerSnapshot, chapter: ChapterDocument | undefined, frames: readonly Frame[]): RuntimeState {
    const nodeId = nodeIdOf(snapshot.step)
    const playedFrom = frames.flatMap(frame => frame.playId === undefined ? [] : [frame.playId])

    return {
        page:
        chapter === undefined || nodeId === null
            ? null
            : { chapterId: chapter.id, nodeId, ...(playedFrom.length === 0 ? {} : { playedFrom }) },
        decisions: snapshot.decisions,
        counters: snapshot.counters,
        names: snapshot.names,
        seed: snapshot.seed,
        ...(snapshot.lists === undefined ? {} : { lists: snapshot.lists }),
        ...(snapshot.dungeons === undefined ? {} : { dungeons: snapshot.dungeons }),
        stage: snapshot.stage,
        choices: snapshot.choices,
    }
}

/**
 * Where a saved page is in the story: the page itself, wherever its chapter now stands, else the start
 * of its chapter, else the start of the story. The dungeons tell which scene a walk's mark plays, and the parties in
 * them whether the walk is still under way.
 */
export function resumePointOf(
    page: RuntimeState['page'],
    chapters: readonly ChapterDocument[],
    scenes: ReadonlyMap<string, ChapterDocument>,
    dungeons: readonly StoredDungeon[] = [],
    parties: DungeonStates = {},
): ResumePoint {
    // A walk the party is no longer in was stopped by the scene saved in: the story goes on after it.
    const isWalkOver = (walkId: string) => !Object.values(parties).some(party => party.walkId === walkId)

    if (page === null) {
        return { outcome: 'storyStart', chapterIndex: -1, frames: [] }
    }

    for (const [chapterIndex, chapter] of chapters.entries()) {
        const frames = framesAlong(chapter.nodes, [...(page.playedFrom ?? []), page.nodeId], scenes, dungeons, isWalkOver)

        if (frames !== null) {
            return { outcome: 'exact', chapterIndex, frames }
        }
    }
    const chapterIndex = chapters.findIndex(chapter => chapter.id === page.chapterId)

    return chapterIndex === -1
        ? { outcome: 'storyStart', chapterIndex: -1, frames: [] }
        : { outcome: 'chapterStart', chapterIndex, frames: [{ nodes: chapters[chapterIndex]?.nodes ?? [], index: 0 }] }
}

/** The snapshot a playthrough resumes from, before playing on to its first stop. */
export function resumedSnapshot(state: RuntimeState, point: ResumePoint): PlayerSnapshot {
    // A page of full-screen text joins its screen as it is shown: played again here, it must not be there twice.
    const resumed = point.frames.at(-1)?.nodes[point.frames.at(-1)?.index ?? 0]
    const stage = point.outcome === 'storyStart' ? EMPTY_STAGE : state.stage
    const lastPageId = stage.screenfulPageIds.at(-1)
    const isResumedPageLast = (resumed?.type === 'page' || resumed?.type === 'observe') && lastPageId !== undefined
        && nodeIdOfPage(lastPageId) === resumed.id

    return {
        step: { type: 'end', endingId: null },
        stage: point.outcome === 'exact' && isResumedPageLast
            ? { ...stage, screenfulPageIds: stage.screenfulPageIds.slice(0, -1) }
            : stage,
        decisions: state.decisions,
        counters: state.counters,
        names: state.names,
        seed: state.seed,
        choices: state.choices,
        ...(state.lists === undefined ? {} : { lists: state.lists }),
        ...(state.dungeons === undefined ? {} : { dungeons: state.dungeons }),
    }
}
