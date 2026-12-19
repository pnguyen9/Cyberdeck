import { dungeonsOf } from '../format/dungeons'
import { nameOf } from '../format/names'
import type { StoredChoice, StoredDungeon, StoredNode, StoredWalk } from '../format/storyFormat'
import { flattenStoredNodes, innerListsOf, testedIdsIn } from '../format/storyNodes'
import { chaptersInOrder, scenesOf, type PlayableStory } from '../runtime/playableStory'

const testedDecisionsByStory = new WeakMap<PlayableStory, Map<string, ReadonlySet<string>>>()

/** A test of a decision or counter, and where the value it reads was last given along the way to it. */
interface ValueRead {
    id: string
    /** The chapters, read in order, are one sequence. Each scene is a sequence of its own. */
    sequence: string
    /** Positions in the sequence, in reading order. */
    at: number
    /**
     * Where the story last gave the value a new value before the test, on every way there. Null when
     * the value may come from anywhere before.
     */
    lastSetAt: number | null
}

const valueReadsByStory = new WeakMap<PlayableStory, readonly ValueRead[]>()

/**
 * Every test of the story, with where its value was last given on the way to it. For example, a
 * counter drawn just before each test of it, or a decision set or chosen right before the test.
 *
 * The story's lists are read in order:
 * - a branch starts from what its block had given;
 * - a loop's body runs at least once, so what it gives before anything that may leave it still holds
 *   after the loop;
 * - a scene starts from nothing given.
 */
function valueReads(story: PlayableStory): readonly ValueRead[] {
    const known = valueReadsByStory.get(story)

    if (known !== undefined) {
        return known
    }
    const singleDecisionIds = new Set(story.project.decisions.filter(decision => !decision.multiple).map(decision => decision.id))
    const dungeons = new Map(dungeonsOf(story.project).map(dungeon => [dungeon.id, dungeon]))
    const reads: ValueRead[] = []
    const leavesLoop = (node: StoredNode): boolean =>
        node.type === 'break' || node.type === 'ending' || innerListsOf(node).some(list => list.nodes.some(leavesLoop))
    const readSequence = (sequence: string, documents: readonly { nodes: StoredNode[] }[]) => {
        const positions = new Map(documents.flatMap(document => flattenStoredNodes(document.nodes)).map((node, index) => [node.id, index]))
        const read = (ids: readonly string[], node: StoredNode, given: ReadonlyMap<string, number>) => {
            for (const id of ids) {
                reads.push({ id, sequence, at: positions.get(node.id) ?? 0, lastSetAt: given.get(id) ?? null })
            }
        }
        /** Walks a list, knowing where each value was last given. Returns where each was given as the list ends. */
        const walk = (nodes: readonly StoredNode[], givenAtStart: ReadonlyMap<string, number>): Map<string, number> => {
            const given = new Map(givenAtStart)
            const give = (id: string, node: StoredNode) => given.set(id, positions.get(node.id) ?? 0)
            // Setting a decision that holds several values adds one to them. Only a single-value decision
            // is given a new value.
            const giveDecision = (decisionId: string, node: StoredNode) => {
                if (singleDecisionIds.has(decisionId)) {
                    give(decisionId, node)
                }
            }

            for (const node of nodes) {
                switch (node.type) {
                    case 'count':
                        if (node.from !== undefined) {
                            read([node.from.counterId], node, given)
                        }

                        if (node.operation === 'add') {
                            read([node.counterId], node, given)
                        } else {
                            give(node.counterId, node)
                        }
                        break
                    case 'askNumber':
                        give(node.counterId, node)
                        break
                    case 'copy':
                        read([node.fromDecisionId], node, given)
                        giveDecision(node.decisionId, node)
                        break
                    case 'draw':
                        if (node.notInDecisionId !== null) {
                            read([node.notInDecisionId], node, given)
                        }
                        giveDecision(node.decisionId, node)
                        break
                    case 'set':
                    case 'askCode':
                        giveDecision(node.decisionId, node)
                        break
                    case 'choice':
                        node.options.forEach(option => option.condition !== null && read(testedIdsIn(option.condition), node, given))
                        giveDecision(node.decisionId, node)
                        break
                    case 'walk': {
                        // A walk tests its marks' conditions, and leaving it gives the dungeon's decision a value.
                        const dungeon = dungeons.get(node.dungeonId)

                        dungeon?.marks.forEach(mark => [mark.condition, mark.door?.lockedUntil].forEach(condition =>
                            condition !== undefined && read(testedIdsIn(condition), node, given)))

                        if (dungeon !== undefined) {
                            giveDecision(dungeon.decisionId, node)
                        }
                        break
                    }
                    case 'condition':
                        node.branches.forEach(branch => branch.condition !== null && read(testedIdsIn(branch.condition), node, given))
                        node.branches.forEach(branch => walk(branch.nodes, given))
                        break
                    case 'loop': {
                        walk(node.nodes, given)
                        const beforeLeaving = node.nodes.findIndex(leavesLoop)

                        walk(beforeLeaving === -1 ? node.nodes : node.nodes.slice(0, beforeLeaving), given).forEach((at, id) => given.set(id, at))
                        break
                    }
                    default:
                        break
                }
            }
            return given
        }

        documents.forEach(document => walk(document.nodes, new Map()))
    }
    const chapters = chaptersInOrder(story)

    readSequence('chapters', chapters)

    for (const chapter of chapters) {
        if (chapter.condition !== undefined) {
            testedIdsIn(chapter.condition).forEach(id => reads.push({ id, sequence: 'chapters', at: 0, lastSetAt: null }))
        }
    }

    for (const [sceneId, scene] of scenesOf(story)) {
        readSequence(sceneId, [scene])
    }
    valueReadsByStory.set(story, reads)
    return reads
}

/**
 * Names of the decisions and counters whose value at a choice may still change what follows. Such a
 * value is tested ahead before the story gives it a new value after the choice. Tests ahead include
 * those that offer options, choose branches and play chapters, and those in the scenes, since scenes
 * may be played ahead. A loop around the choice may test anything again, so every name tested in it
 * counts.
 */
export function decisionsTestedFrom(story: PlayableStory, choiceId: string): ReadonlySet<string> {
    const cache = testedDecisionsByStory.get(story) ?? new Map<string, ReadonlySet<string>>()

    testedDecisionsByStory.set(story, cache)
    const cached = cache.get(choiceId)

    if (cached !== undefined) {
        return cached
    }
    const chapterNodes = chaptersInOrder(story).flatMap(chapter => flattenStoredNodes(chapter.nodes))
    const scenes = [...scenesOf(story)]
    const sceneOfChoice = scenes.find(([, scene]) => flattenStoredNodes(scene.nodes).some(node => node.id === choiceId))
    const sequence = sceneOfChoice?.[0] ?? 'chapters'
    const sequenceNodes = sceneOfChoice === undefined ? chapterNodes : flattenStoredNodes(sceneOfChoice[1].nodes)
    const choiceAt = sequenceNodes.findIndex(node => node.id === choiceId)
    // The outermost loop around the choice, by the positions it spans. Its body comes round again.
    const loop =
        sequenceNodes.flatMap((node, at) =>
            node.type === 'loop' && flattenStoredNodes(node.nodes).some(inner => inner.id === choiceId)
                ? [{ start: at, end: at + flattenStoredNodes(node.nodes).length }]
                : [])[0] ?? null
    // A test ahead finds what the paths to the choice left, unless the story gives the value a new one
    // after the choice, on the way to the test. Every scene may be played ahead. So may the chapters
    // after a choice in a scene. But a test there whose value is given on the way to it never finds
    // what came before.
    const matters = (read: ValueRead) => {
        if (read.sequence !== sequence) {
            return read.lastSetAt === null
        }

        if (choiceAt === -1) {
            return true
        }

        if (read.at > choiceAt) {
            return read.lastSetAt === null || read.lastSetAt < choiceAt
        }
        // Before the choice, a test is only ahead on the loop's next round. The value counts unless the
        // loop gives it again on that round, before the test.
        return loop !== null && read.at >= loop.start && read.at <= loop.end
            && !(read.lastSetAt !== null && read.lastSetAt > loop.start && read.lastSetAt < read.at)
    }
    const testedIds = new Set(valueReads(story).filter(matters).map(read => read.id))
    // The clock's counters change by themselves, so a point of the map is the same whatever the hour.
    const names = new Set([...story.project.decisions, ...story.project.counters.filter(counter => counter.clock === undefined)]
        .filter(named => testedIds.has(named.id)).map(named => named.name))

    cache.set(choiceId, names)
    return names
}

/**
 * The choices of the story by identifier, for showing their options on the map. A walk is one too, its
 * options the marks that lead on from it, by letter.
 */
export function choicesOf(story: PlayableStory): Map<string, StoredChoice> {
    const dungeons = new Map(dungeonsOf(story.project).map(dungeon => [dungeon.id, dungeon]))

    // Scenes are included, since a choice made in one is a point of the map too.
    return new Map(story.chapters
        .flatMap(chapter => flattenStoredNodes(chapter.nodes))
        .flatMap(node => {
            const dungeon = node.type === 'walk' ? dungeons.get(node.dungeonId) : undefined

            return node.type === 'choice' ? [[node.id, node] as const]
                : node.type === 'walk' && dungeon !== undefined ? [[node.id, walkAsChoice(node, dungeon, story)] as const]
                    : []
        }))
}

/**
 * A walk as the map shows it, a choice whose options are the marks leading on from it: each way out, named
 * by its value, and each mark playing a scene, named by the scene.
 */
function walkAsChoice(walk: StoredWalk, dungeon: StoredDungeon, story: PlayableStory): StoredChoice {
    const decision = story.project.decisions.find(candidate => candidate.id === dungeon.decisionId)
    const scenes = scenesOf(story)

    return {
        type: 'choice',
        id: walk.id,
        decisionId: dungeon.decisionId,
        options: dungeon.marks.flatMap(mark => {
            const text = mark.wayOutValueId === undefined
                ? mark.sceneId === undefined ? null : scenes.get(mark.sceneId)?.title ?? null
                : nameOf(decision?.values, mark.wayOutValueId)

            return text === null ? [] : [{ id: mark.letter, text, valueId: mark.wayOutValueId ?? '', condition: mark.condition ?? null }]
        }),
    }
}
