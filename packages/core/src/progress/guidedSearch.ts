import type { ChapterDocument, StoredCondition, StoredNode } from '../format/storyFormat'
import { flattenStoredNodes } from '../format/storyNodes'
import type { PlayableStory } from '../runtime/playableStory'
import type { StoryRuntime } from '../runtime/storyRuntime'
import type { RuntimeState } from '../runtime/runtimeState'
import {
    branchAt,
    isBranchingStop,
    movesFrom,
    questionIdOf,
    readOnToStop,
    startedRuntime,
    type StopBudget,
    type StopMove,
} from '../runtime/storyWalk'
import type { ProfileMemory } from '../runtime/profileValues'
import { stateKeyOf } from './playing'
import { required } from '../shared/required'

/** Stops visited at most by one search, pages and choices together. */
const MAXIMUM_STOPS = 40_000
/** Paths kept waiting at most: past them, only the most promising half stay. */
const MAXIMUM_WAITING = 400

/** What a target needs: counters to reach, decisions to hold a value. */
type Requirement =
    | { type: 'counter'; counterId: string; operator: '=' | '!=' | '<' | '<=' | '>' | '>='; amount: number }
    | { type: 'decision'; decisionId: string; valueId: string }

/**
 * A way to a choice or an ending that only some values open, `[if: MikaBond >= 2]` before it, or an
 * option offered only then: the options to take from the start, null when none was found. The search
 * plays the paths whose values come nearest to what the target needs first, each state once.
 */
export function findGuidedPath(
    story: PlayableStory,
    targetNodeId: string,
    memory: ProfileMemory = { memoryIds: [], endingIds: [] },
): StopMove[] | null {
    const requirements = requirementsOf(story, targetNodeId)
    const target = story.chapters.flatMap(chapter => flattenStoredNodes(chapter.nodes)).find(node => node.id === targetNodeId)

    if (target === undefined) {
        return null
    }
    const isTarget = (runtime: StoryRuntime) => {
        const step = runtime.snapshot.step

        return target.type === 'ending'
            ? step.type === 'end' && step.endingId === target.endingId
            : step.type === 'choice' && step.choice.id === targetNodeId
    }
    const budget: StopBudget = { stops: MAXIMUM_STOPS }
    const scoreOf = (state: RuntimeState) => requirements.reduce((score, requirement) => score + nearness(requirement, state), 0)

    const explored = new Set<string>()
    let waiting: { runtime: StoryRuntime; moves: StopMove[]; score: number }[] = [
        { runtime: startedRuntime(story, memory), moves: [], score: 0 },
    ]

    try {
        while (waiting.length > 0 && budget.stops > 0) {
            // The most promising path comes first. Of two alike, the shorter one does.
            waiting.sort((first, second) => second.score - first.score || first.moves.length - second.moves.length)
            const { runtime, moves } = required(waiting.shift())

            readOnToStop(runtime, budget)

            if (isTarget(runtime)) {
                return moves
            }
            const step = runtime.snapshot.step

            if (!isBranchingStop(step)) {
                continue
            }
            const state = runtime.exportState()
            const key = stateKeyOf(story, state, questionIdOf(step))

            if (explored.has(key)) {
                continue
            }
            explored.add(key)

            for (const move of movesFrom(step)) {
                const branch = branchAt(story, memory, runtime.memoryIds, state, move, budget)

                waiting.push({ runtime: branch, moves: [...moves, move], score: scoreOf(branch.exportState()) })
            }

            // Only the most promising paths are kept waiting: a story of many choices has too many.
            if (waiting.length > MAXIMUM_WAITING) {
                waiting = waiting.sort((first, second) => second.score - first.score).slice(0, MAXIMUM_WAITING / 2)
            }
        }
    } catch {
        // A path that loops without showing anything ends the search.
    }
    return null
}

/** How near a state is to a requirement, from 0 to 1: a counter at 1 of the 2 it needs is halfway. */
function nearness(requirement: Requirement, state: RuntimeState): number {
    if (requirement.type === 'decision') {
        const chosen = Object.hasOwn(state.decisions, requirement.decisionId) ? state.decisions[requirement.decisionId] ?? [] : []

        return chosen.includes(requirement.valueId) ? 1 : 0
    }
    const count = Object.hasOwn(state.counters, requirement.counterId) ? state.counters[requirement.counterId] ?? 0 : 0

    switch (requirement.operator) {
        case '>=':
        case '>': {
            const needed = requirement.operator === '>' ? requirement.amount + 1 : requirement.amount

            return needed <= 0 ? (count >= needed ? 1 : 0) : Math.max(0, Math.min(count / needed, 1))
        }
        case '<':
            return count < requirement.amount ? 1 : 0
        case '<=':
            return count <= requirement.amount ? 1 : 0
        case '=':
            return count === requirement.amount ? 1 : 0
        case '!=':
            return count !== requirement.amount ? 1 : 0
    }
}

/**
 * What opens a node: the conditions of the blocks around it and of its chapter, and for a decision
 * they test, the conditions of the options giving it that value (`Evening is Mika`, offered only
 * `[if: MikaBond >= 2]`).
 */
function requirementsOf(story: PlayableStory, targetNodeId: string): Requirement[] {
    const conditions: StoredCondition[] = []

    for (const document of story.chapters) {
        const around = conditionsAround(document.nodes, targetNodeId, [])

        if (around !== null) {
            conditions.push(...(document.condition === undefined ? [] : [document.condition]), ...around)
            break
        }
    }
    const requirements = conditions.flatMap(requirementsIn)
    const options = story.chapters.flatMap((document: ChapterDocument) => flattenStoredNodes(document.nodes))
        .flatMap(node => node.type === 'choice' ? node.options.map(option => ({ decisionId: node.decisionId, ...option })) : [])
    const opening = requirements.flatMap(requirement => requirement.type !== 'decision' ? [] : options
        .flatMap(option => option.decisionId === requirement.decisionId && option.valueId === requirement.valueId && option.condition !== null
            ? requirementsIn(option.condition) : []))

    return [...requirements, ...opening]
}

/** The conditions of the branches leading to a node, null when it is not in these nodes. */
function conditionsAround(
    nodes: readonly StoredNode[],
    targetNodeId: string,
    conditions: readonly StoredCondition[],
): StoredCondition[] | null {
    for (const node of nodes) {
        if (node.id === targetNodeId) {
            return [...conditions]
        }

        if (node.type === 'condition') {
            for (const branch of node.branches) {
                const found = conditionsAround(
                    branch.nodes,
                    targetNodeId,
                    branch.condition === null ? conditions : [...conditions, branch.condition],
                )

                if (found !== null) {
                    return found
                }
            }
        } else if (node.type === 'loop') {
            const found = conditionsAround(node.nodes, targetNodeId, conditions)

            if (found !== null) {
                return found
            }
        }
    }
    return null
}

/** The requirements a condition states: every part of an `and`, the first way of an `or`. */
function requirementsIn(condition: StoredCondition): Requirement[] {
    switch (condition.type) {
        case 'and':
            return condition.conditions.flatMap(requirementsIn)
        case 'or':
            return condition.conditions.length === 0 ? [] : requirementsIn(required(condition.conditions[0]))
        case 'is':
            return condition.negated ? [] : [{ type: 'decision', decisionId: condition.decisionId, valueId: condition.valueId }]
        case 'counter':
            return condition.otherCounterId !== undefined
                ? []
                : [{ type: 'counter', counterId: condition.counterId, operator: condition.operator, amount: condition.amount }]
        default:
            return []
    }
}
