import { codesLeadingEachWay } from '../format/codes'
import type { PlayableStory } from './playableStory'
import type { ProfileMemory } from './profileValues'
import { nodeIdOf, type PlayerStep } from './playerSnapshot'
import type { RuntimeState } from './runtimeState'
import { StoryRuntime } from './storyRuntime'

// Walking a story as a search does: reading on to the next stop that branches, then trying each way on
// from there. Path finding, the stages ahead and the progress map all walk this way.

/** Stops a walk may still make, read on and branched alike, shared by every path it plays. */
export interface StopBudget {
    stops: number
}

/** How the stops that do not branch are answered on the way. */
export interface ReadingOn {
    /** Whether a grid is answered by picking its first place, or ends the reading. */
    pickGrid: boolean
    /** A node the reading stops at, whatever it is. */
    stopAtNodeId?: string
}

/** A stop that leads more than one way: a choice, a code typed right or wrong, or a walk left by its ways out. */
export type BranchingStop = Extract<PlayerStep, { type: 'choice' | 'askCode' | 'walk' }>

/**
 * A way on from a stop that branches: an option of a choice, a code typed right or wrong, or a mark a walk
 * reaches, by its letter: a way out left by, or a scene played.
 */
export type StopMove =
    | { type: 'option'; optionId: string }
    | { type: 'code'; codeId: string; isRight: boolean }
    | { type: 'mark'; walkId: string; letter: string }

export function isBranchingStop(step: PlayerStep): step is BranchingStop {
    return step.type === 'choice' || step.type === 'askCode' || step.type === 'walk'
}

/** The node a branching stop asks at: the choice, the code asked, or the walk. */
export function questionIdOf(stop: BranchingStop): string {
    return stop.type === 'choice' ? stop.choice.id : stop.type === 'walk' ? stop.walk.id : stop.ask.id
}

/** A runtime at the start of the story, the same draws each time so that a walk finds the same paths. */
export function startedRuntime(story: PlayableStory, memory: ProfileMemory): StoryRuntime {
    const runtime = new StoryRuntime(story)

    runtime.useMemory(memory)
    runtime.start(0)
    return runtime
}

/** A runtime at a saved state, with the memory it is walked with. */
export function runtimeAt(story: PlayableStory, memory: ProfileMemory, state: RuntimeState): StoryRuntime {
    const runtime = new StoryRuntime(story)

    runtime.useMemory(memory)
    runtime.restoreState(state)
    return runtime
}

/**
 * Answers the stop the runtime is at when it does not branch: a page reads on, a name or a number asked
 * is left to what is proposed, a grid is picked at its first place when asked to. False, and nothing
 * done, at any other stop.
 */
export function stepOn(runtime: StoryRuntime, reading: ReadingOn): boolean {
    const step = runtime.snapshot.step

    switch (step.type) {
        case 'page':
            runtime.next()
            return true
        case 'ask':
            runtime.answer('')
            return true
        case 'askNumber':
            runtime.answerNumber(null)
            return true
        case 'grid':
            if (reading.pickGrid) {
                runtime.pickCell(1)
            }
            return reading.pickGrid
        default:
            return false
    }
}

/**
 * Reads on to the next stop that branches, the end, or the node to stop at, each stop read on taken from
 * the budget. A grid ends the reading unless it is to be picked.
 */
export function readOnToStop(runtime: StoryRuntime, budget: StopBudget, reading: ReadingOn = { pickGrid: false }) {
    while (
        budget.stops > 0
        && (reading.stopAtNodeId === undefined || nodeIdOf(runtime.snapshot.step) !== reading.stopAtNodeId)
        && stepOn(runtime, reading)
    ) {
        budget.stops--
    }
}

/**
 * Every way on from a choice, each option offered; from a code, right then wrong; from a walk, each mark
 * that does something as the walk was reached, the party sent straight there.
 */
export function movesFrom(stop: BranchingStop): StopMove[] {
    switch (stop.type) {
        case 'choice':
            return stop.choice.options.map(option => ({ type: 'option', optionId: option.id }))
        case 'walk':
            return stop.marksOffered.map(mark => ({ type: 'mark', walkId: stop.walk.id, letter: mark.letter }))
        case 'askCode':
            return [true, false].map(isRight => ({ type: 'code', codeId: stop.ask.id, isRight }))
    }
}

/** Takes a way on from the stop the runtime is at: picks the option, types a code that is right or wrong, or reaches a mark. */
export function takeMove(runtime: StoryRuntime, move: StopMove) {
    const step = runtime.snapshot.step

    if (move.type === 'option' && step.type === 'choice') {
        runtime.choose(move.optionId)
        return
    }

    if (move.type === 'mark' && step.type === 'walk' && step.walk.id === move.walkId) {
        runtime.reachMark(move.letter)
        return
    }

    if (move.type === 'code' && step.type === 'askCode' && step.ask.id === move.codeId) {
        const { right, wrong } = codesLeadingEachWay(step.ask)

        runtime.answerCode(move.isRight ? right : wrong)
        return
    }
    throw new Error(`The way on ${JSON.stringify(move)} does not fit the stop ${String(nodeIdOf(step))}`)
}

/**
 * A path going on from a branching stop by one way, from the state saved there: it remembers what the
 * path so far gained, as the playthrough would, so that `[if: remembered …]` ahead follows it. A search
 * that counts its stops gives its budget, which the branch takes one stop from.
 */
export function branchAt(
    story: PlayableStory,
    memory: ProfileMemory,
    gainedMemoryIds: readonly string[],
    state: RuntimeState,
    move: StopMove,
    budget?: StopBudget,
): StoryRuntime {
    if (budget) {
        budget.stops--
    }
    const branch = runtimeAt(story, { memoryIds: [...new Set([...memory.memoryIds, ...gainedMemoryIds])], endingIds: memory.endingIds }, state)

    takeMove(branch, move)
    return branch
}
