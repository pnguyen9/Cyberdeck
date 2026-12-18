import { testedIdsOf } from '../format/storyNodes'
import type { PlayableStory } from './playableStory'
import type { RuntimeState } from './runtimeState'
import { nodeIdOf } from './playerSnapshot'
import { required } from '../shared/required'
import {
    branchAt,
    isBranchingStop,
    movesFrom,
    questionIdOf,
    readOnToStop,
    startedRuntime,
    type StopBudget,
    type StopMove,
} from './storyWalk'
import type { ProfileMemory } from './profileValues'

/** Stops visited in all before the search gives up: deep enough for any story, quick enough for a click. */
const MAXIMUM_STOPS = 50_000

export interface FoundPath {
    /** The state on reaching the node, as a save holds it. */
    state: RuntimeState
    /** The moves made from the start, options picked and codes typed: the path can be replayed from them. */
    moves: StopMove[]
}

/**
 * The shortest way to reach a page or choice when playing the story, for previewing from it: the
 * stage then shows what a player would see there. Paths are tried breadth first, each choice reached
 * with given values of the decisions and counters conditions test being explored once, so that loops
 * end, and a loop counting up for ever does not hide the way out. A code is a choice of two: typed
 * right, or wrong. Each option goes on from the state at its choice, so that the story is played
 * once, not again for every option. Null when no path reaches the node.
 */
export function findPathTo(
    story: PlayableStory,
    nodeId: string,
    memory: ProfileMemory = { memoryIds: [], endingIds: [] },
): FoundPath | null {
    const explored = new Set<string>()
    const budget: StopBudget = { stops: MAXIMUM_STOPS }
    const testedIds = testedIdsOf(story.chapters)
    const tested = (values: Readonly<Record<string, unknown>>) =>
        JSON.stringify(
            Object.entries(values)
                .filter(([id]) => testedIds.has(id))
                .sort(([first], [second]) => first.localeCompare(second)),
        )

    try {
        // The same draws at every search, so that a page is found or not the same way each time.
        const queue = [{ runtime: startedRuntime(story, memory), moves: [] as StopMove[] }]

        for (let next = 0; next < queue.length; next++) {
            const { runtime, moves } = required(queue[next])

            // Pages are read on. Names asked for are left to their defaults, a grid is picked at its first place.
            readOnToStop(runtime, budget, { pickGrid: true, stopAtNodeId: nodeId })
            const step = runtime.snapshot.step

            if (nodeIdOf(step) === nodeId) {
                return { state: runtime.exportState(), moves }
            }

            if (budget.stops <= 0) {
                return null
            }

            if (!isBranchingStop(step)) {
                continue
            }
            // A choice of a scene leads elsewhere from each play of it: where it was played from counts.
            // So do memories gained on the way: they open pages a path without them never reaches.
            const state = runtime.exportState()
            const gainedMemoryIds = runtime.memoryIds
            const memoriesKey = [...gainedMemoryIds].sort().join(',')
            const playedFrom = JSON.stringify(state.page?.playedFrom ?? [])
            const key = `${questionIdOf(step)}:${playedFrom}:${tested(state.decisions)}:${tested(state.counters)}:${memoriesKey}`

            if (explored.has(key)) {
                continue
            }
            explored.add(key)

            for (const move of movesFrom(step)) {
                queue.push({ runtime: branchAt(story, memory, gainedMemoryIds, state, move, budget), moves: [...moves, move] })
            }
        }
        return null
    } catch {
        // A story that loops without showing anything has no path to offer.
        return null
    }
}
