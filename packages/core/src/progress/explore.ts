import { flattenStoredNodes } from '../format/storyNodes'
import type { PlayableStory } from '../runtime/playableStory'
import { makesMapPoints } from '../runtime/stageState'
import type { StoryRuntime } from '../runtime/storyRuntime'
import type { RuntimeState } from '../runtime/runtimeState'
import {
    branchAt,
    isBranchingStop,
    movesFrom,
    questionIdOf,
    readOnToStop,
    startedRuntime,
    takeMove,
    type BranchingStop,
    type StopBudget,
    type StopMove,
} from '../runtime/storyWalk'
import type { ProfileMemory } from '../runtime/profileValues'
import { toSave } from '../saves/saveData'
import { findGuidedPath } from './guidedSearch'
import { EXPLORED_AT, stateKeyOf } from './playing'
import { emptyProgress, isSameTarget, type PendingOption, type ProgressData, type ProgressPoint, type ProgressTarget } from './progress'
import { required } from '../shared/required'

/** States explored at most, all choices together: past them, the broad exploration stops. */
const MAXIMUM_STATES = 5000
/**
 * States each choice is explored from at most. The values that matter ahead combine, and a story of
 * a dozen choices could be reached in thousands of ways. Every option of every choice is explored all
 * the same. What only some values open is then searched for.
 */
const STATES_PER_CHOICE = 8
/** Stops visited at most by the broad exploration, pages and choices together: a story that never ends stops being explored. */
const MAXIMUM_STOPS = 60_000
/** Stops a path found by a search may take to be drawn, played again from the start. */
const STOPS_TO_DRAW_A_PATH = 5_000
/** Searching for what the broad exploration missed stops after this long, so that the editor answers. */
const SEARCH_MILLISECONDS = 2000
/**
 * How many rounds a loop makes on the map. A choice asked again on the same path by a loop, such as
 * a second stop of the afternoon, starts a new round. In a new round, that choice and every choice
 * after it in the same chapter, including those of the scenes it plays, are points of their own.
 * Past this many rounds, the last round leads back to itself.
 */
const MAXIMUM_ROUNDS = 3

/** How many times each choice place was reached on a path so far, and the chapter or play it is in. */
type Repeats = ReadonlyMap<string, { times: number; scope: string }>

/**
 * Every path of the story, as if a player had taken every option of every choice from the start: a
 * map for the author.
 *
 * Each choice is one point, wherever it is reached from. The exceptions: a choice in a scene is a
 * point for each play of the scene, and a choice a loop asks again is a point for each round. A point
 * holds the state of the first path to reach it, to preview from, and for each option the state of a
 * path that offered it. Each option leads to every place its paths went.
 *
 * Each state a choice is reached in is explored once, so that loops end. That makes a few states per
 * choice at most, combining only the values that matter ahead. Pages are read on, and names and
 * numbers asked for are left to what is proposed. A grid of picture buttons ends a path, since it is
 * a board to play, not a choice to map. A part played as a game, `[game mode]`, makes no points: its
 * options are explored all the same, and the paths out of it are linked to the choice before it. A
 * code makes no point either: it is followed typed right and typed wrong, each state it is asked in
 * once, so that a riddle retried in a loop ends, and the paths out of it are linked to the choice
 * before it.
 *
 * A choice or an ending still missing is then searched for, starting from the paths nearest to the
 * values that open it, and its way is drawn. `isWhole` is false when some choice or ending is not on
 * the map: it lies past a grid, or no search gathered the values that open it in time. Time is
 * measured with `now`, in milliseconds.
 */
export function exploreStory(
    story: PlayableStory,
    now: () => number,
    memory: ProfileMemory = { memoryIds: [], endingIds: [] },
): { progress: ProgressData; isWhole: boolean } {
    const points = new Map<string, ProgressPoint>()
    const endingIds: string[] = []
    const budget: StopBudget = { stops: MAXIMUM_STOPS }
    const exploredStates = new Set<string>()
    const statesByChoice = new Map<string, number>()
    /** Choices reached in a part played as a game: they make no points, and are no less explored. */
    const gameChoiceIds = new Set<string>()
    /** The points of walks: a mark's scene coming back to its walk draws no line. */
    const walkPointKeys = new Set<string>()

    /** Where a choice is: the choice, and in a scene, where the scene was played from. */
    const choicePlaceOf = (state: RuntimeState, choiceId: string) => `${choiceId}:${JSON.stringify(state.page?.playedFrom ?? [])}`
    /** The chapter each `[play]` is written in: a scene's choices count in the chapter that played it. */
    const chapterOfPlay = new Map(
        story.chapters.flatMap(chapter =>
            flattenStoredNodes(chapter.nodes).flatMap(node => (node.type === 'play' ? [[node.id, chapter.id] as const] : []))),
    )
    /**
     * Where a choice is on a path: its place, and the round of its chapter, the most times a choice of
     * that chapter, or of a scene it played, was reached on the path.
     */
    const reached = (state: RuntimeState, choiceId: string, repeats: Repeats) => {
        const place = choicePlaceOf(state, choiceId)
        const outermostPlay = state.page?.playedFrom?.[0]
        const scope = (outermostPlay === undefined ? undefined : chapterOfPlay.get(outermostPlay)) ?? state.page?.chapterId ?? ''
        const times = Math.min((repeats.get(place)?.times ?? 0) + 1, MAXIMUM_ROUNDS)
        const next = new Map(repeats).set(place, { times, scope })
        const round = Math.max(...[...next.values()].filter(entry => entry.scope === scope).map(entry => entry.times))

        return { pointKey: `${place}#${String(round)}`, repeats: next }
    }
    /** Draws a choice reached, with the options it offers in this state. */
    const recordPoint = (state: RuntimeState, choiceId: string, pointKey: string, offered: readonly { id: string }[]) => {
        let point = points.get(pointKey)

        if (point === undefined) {
            point = {
                key: pointKey,
                chapterId: required(state.page).chapterId,
                choiceId,
                reachedAt: EXPLORED_AT,
                save: toSave(story, state, EXPLORED_AT),
                taken: [],
                offeredIn: {},
            }
            points.set(pointKey, point)
        }
        const offeredIn = point.offeredIn ?? {}
        const newlyOffered = offered.filter(option => !Object.hasOwn(offeredIn, option.id))

        if (newlyOffered.length > 0) {
            const save = Object.keys(offeredIn).length === 0 ? point.save : toSave(story, state, EXPLORED_AT)

            point.offeredIn = { ...offeredIn, ...Object.fromEntries(newlyOffered.map(option => [option.id, save])) }
        }
    }
    /**
     * An option leads to each place its paths went: by the values gathered before, the same option may
     * lead to a scene's choice on one path and to the next chapter on another.
     */
    const link = (arrivedBy: PendingOption | null, target: ProgressTarget) => {
        if (arrivedBy === null || (target.type === 'point' && target.key === arrivedBy.pointKey && walkPointKeys.has(target.key))) {
            return
        }
        const point = points.get(arrivedBy.pointKey)

        if (point !== undefined && !point.taken.some(option => option.optionId === arrivedBy.optionId && isSameTarget(option.next, target))) {
            point.taken = [...point.taken, { optionId: arrivedBy.optionId, next: target }]
        }
    }
    /** Draws a choice or a walk reached, with what it offers in this state: a walk's marks by their letter. */
    const recordStop = (state: RuntimeState, step: Exclude<BranchingStop, { type: 'askCode' }>, pointKey: string) => {
        if (step.type === 'walk') {
            walkPointKeys.add(pointKey)
        }
        const offered = step.type === 'choice' ? step.choice.options : step.marksOffered.map(mark => ({ id: mark.letter }))

        recordPoint(state, questionIdOf(step), pointKey, offered)
    }
    const recordEnd = (endingId: string | null, arrivedBy: PendingOption | null) => {
        if (endingId !== null && !endingIds.includes(endingId)) {
            endingIds.push(endingId)
        }
        link(arrivedBy, { type: 'end', endingId })
    }

    const queue: ({ runtime: StoryRuntime; arrivedBy: PendingOption | null; repeats: Repeats } | undefined)[] = [
        { runtime: startedRuntime(story, memory), arrivedBy: null, repeats: new Map() },
    ]

    for (let next = 0; next < queue.length && budget.stops > 0; next++) {
        const { runtime, arrivedBy, repeats } = required(queue[next])

        // A path played is let go of: a large story explores thousands.
        queue[next] = undefined

        try {
            readOnToStop(runtime, budget)
        } catch {
            // A path that loops without showing anything ends here.
            continue
        }
        const step = runtime.snapshot.step

        if (step.type === 'end') {
            recordEnd(step.endingId, arrivedBy)
            continue
        }

        if (!isBranchingStop(step)) {
            continue
        }
        const questionId = questionIdOf(step)
        const state = runtime.exportState()
        const here = reached(state, questionId, repeats)
        const stateKey = `${here.pointKey} ${stateKeyOf(story, state, questionId)}`
        const statesHere = statesByChoice.get(here.pointKey) ?? 0
        const isNewState = !exploredStates.has(stateKey) && statesHere < STATES_PER_CHOICE

        if (isNewState) {
            exploredStates.add(stateKey)
            statesByChoice.set(here.pointKey, statesHere + 1)
        }

        if (exploredStates.size > MAXIMUM_STATES) {
            break
        }
        // A code asked again by a loop, a riddle retried, or a walk come back to from a mark, starts no new
        // round: only choices count them.
        const repeatsOn = step.type === 'choice' ? here.repeats : repeats
        const pointKey = step.type === 'choice' ? here.pointKey : reached(state, questionId, repeats).pointKey
        const branch = (move: StopMove, from: PendingOption | null) => {
            queue.push({ runtime: branchAt(story, memory, runtime.memoryIds, state, move, budget), arrivedBy: from, repeats: repeatsOn })
        }

        if (step.type === 'askCode' || !makesMapPoints(runtime.snapshot.stage)) {
            if (step.type !== 'askCode') {
                gameChoiceIds.add(questionId)
            }

            if (isNewState) {
                movesFrom(step).forEach(move => branch(move, arrivedBy))
            }
            continue
        }
        recordStop(state, step, pointKey)
        link(arrivedBy, { type: 'point', key: pointKey })

        if (isNewState) {
            movesFrom(step).forEach(move => branch(move, { pointKey, optionId: optionIdOf(move) }))
        }
    }

    // What the broad exploration missed, a choice or an ending some values open, is searched for on its
    // own, the paths nearest to those values first, and its way drawn.
    const nodes = story.chapters.flatMap(chapter => flattenStoredNodes(chapter.nodes))
    const isMissing = (node: (typeof nodes)[number]) =>
        (node.type === 'ending' && !endingIds.includes(node.endingId))
        || (node.type === 'choice' && !gameChoiceIds.has(node.id) && ![...points.values()].some(point => point.choiceId === node.id))
    const searchEndsAt = now() + SEARCH_MILLISECONDS

    for (const target of nodes) {
        if (!isMissing(target)) {
            continue
        }

        if (now() > searchEndsAt) {
            break
        }
        const moves = findGuidedPath(story, target.id, memory)

        if (moves !== null) {
            drawPath(moves)
        }
    }
    // Whole, for the author, when every choice and every ending of the story is on the map.
    const isWhole = !nodes.some(isMissing)

    return { progress: { ...emptyProgress(story), points: [...points.values()], endingIds }, isWhole }

    /** A way found, played from the start and drawn as the exploration draws. A code on it, typed right or wrong as the way needs, is no point. */
    function drawPath(moves: readonly StopMove[]) {
        const runtime = startedRuntime(story, memory)
        const drawing: StopBudget = { stops: STOPS_TO_DRAW_A_PATH }
        let arrivedBy: PendingOption | null = null
        let repeats: Repeats = new Map()

        for (const move of [...moves, null]) {
            readOnToStop(runtime, drawing)
            const step = runtime.snapshot.step

            if (step.type === 'end') {
                recordEnd(step.endingId, arrivedBy)
                return
            }

            if (!isBranchingStop(step)) {
                return
            }

            if (step.type !== 'askCode' && makesMapPoints(runtime.snapshot.stage)) {
                const state = runtime.exportState()
                const here = reached(state, questionIdOf(step), repeats)
                const pointKey = here.pointKey

                repeats = step.type === 'choice' ? here.repeats : repeats
                recordStop(state, step, pointKey)
                link(arrivedBy, { type: 'point', key: pointKey })
                arrivedBy = move === null || move.type === 'code' ? null : { pointKey, optionId: optionIdOf(move) }
            }

            if (move === null) {
                return
            }
            takeMove(runtime, move)
        }
    }
}

/** What a point of the map calls the way on a move takes: a choice's option, or a walk's mark by its letter. A code makes no point. */
function optionIdOf(move: StopMove): string {
    return move.type === 'option' ? move.optionId : move.type === 'mark' ? move.letter : move.codeId
}
