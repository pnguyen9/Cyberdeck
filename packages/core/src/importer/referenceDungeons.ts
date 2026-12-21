import { isFloorSquare, lettersDrawn } from '../format/dungeons'
import { normalizeName } from '../format/names'
import type { ImportProblem, ImportResult, StoryNode, WalkNode } from './importTypes'
import type { KnownDungeon } from './knownNames'
import { checkCondition, isCounter, report, type ReferenceContext } from './referenceContext'

/**
 * The names dungeons use: the counter a sight is read from, and for their marks and every step, the scenes they play,
 * among the project's and the import's, and the decisions and counters their conditions test; and the scene each walk's
 * Menu button plays.
 */
export function checkDungeonReferences(
    result: ImportResult,
    context: ReferenceContext,
    knownScenes: readonly { name: string }[],
    allNodes: readonly StoryNode[],
): void {
    const scenes = new Set([...knownScenes.map(scene => scene.name), ...result.scenes.map(scene => scene.title ?? '')].map(normalizeName))

    for (const walk of allNodes.filter((node): node is WalkNode => node.type === 'walk')) {
        if (walk.menu !== undefined && !scenes.has(normalizeName(walk.menu))) {
            report(context, 'unknownScene', walk.sourceLine, walk.menu)
        }
    }

    for (const dungeon of result.dungeons ?? []) {
        if (typeof dungeon.sight === 'string' && !isCounter(context, dungeon.sight)) {
            report(context, 'unknownCounter', dungeon.sourceLine, dungeon.sight)
        }
    }

    for (const everyStep of (result.dungeons ?? []).flatMap(dungeon => dungeon.everyStep ?? [])) {
        if (everyStep.play !== undefined && !scenes.has(normalizeName(everyStep.play))) {
            report(context, 'unknownScene', everyStep.sourceLine, everyStep.play)
        }
        checkCondition(context, everyStep.condition, everyStep.sourceLine)
    }

    for (const mark of (result.dungeons ?? []).flatMap(dungeon => dungeon.marks)) {
        if (mark.play !== undefined && !scenes.has(normalizeName(mark.play))) {
            report(context, 'unknownScene', mark.sourceLine, mark.play)
        }
        checkCondition(context, mark.condition, mark.sourceLine)
        checkCondition(context, mark.lockedUntil, mark.sourceLine)
        checkCondition(context, mark.showCondition, mark.sourceLine)
    }
}

/**
 * The walks of an import, each into a dungeon drawn there or in the project, from a letter drawn on its
 * map; and the letters a map draws with no `[at …]` sentence, which are plain floor: a warning unless a
 * walk, here or elsewhere in the project, starts there.
 */
export function walkProblems(result: ImportResult, allNodes: readonly StoryNode[], knownDungeons: readonly KnownDungeon[]): ImportProblem[] {
    const walks = allNodes.filter((node): node is WalkNode => node.type === 'walk')
    const known = new Map(knownDungeons.map(dungeon => [normalizeName(dungeon.name), dungeon]))
    const drawn = new Map((result.dungeons ?? []).map(dungeon => [normalizeName(dungeon.name), lettersDrawn(dungeon.rows.map(row => row.squares))]))
    const problems = walks.flatMap((walk): ImportProblem[] => {
        const letters = drawn.get(normalizeName(walk.dungeon)) ?? known.get(normalizeName(walk.dungeon))?.letters

        return letters === undefined ? [{ severity: 'error', code: 'unknownDungeon', line: walk.sourceLine, subject: walk.dungeon }]
            : walk.from === undefined || letters.includes(walk.from.letter) ? []
                : [{ severity: 'error', code: 'unknownWalkStart', line: walk.sourceLine, subject: walk.from.letter }]
    })
    const unsaid = (result.dungeons ?? []).flatMap(dungeon => {
        const name = normalizeName(dungeon.name)
        const said = new Set(dungeon.marks.map(mark => mark.letter))
        const starts = new Set([
            ...walks.flatMap(walk => normalizeName(walk.dungeon) === name && walk.from !== undefined ? [walk.from.letter] : []),
            ...known.get(name)?.startLetters ?? [],
        ])

        return dungeon.rows.flatMap(row => lettersDrawn([row.squares]).map(letter => ({ letter, line: row.sourceLine })))
            .filter(({ letter }, index, all) => !said.has(letter) && !starts.has(letter) && all.findIndex(other => other.letter === letter) === index)
            .map(({ letter, line }): ImportProblem => ({ severity: 'warning', code: 'markWithoutSentence', line, subject: letter }))
    })

    return [...problems, ...unsaid, ...placingProblems(result, allNodes, known)]
}

/** The squares `[place party]` puts the party on: each of a dungeon drawn here or in the project, and floor. */
function placingProblems(result: ImportResult, allNodes: readonly StoryNode[], known: ReadonlyMap<string, KnownDungeon>): ImportProblem[] {
    const drawn = new Map((result.dungeons ?? []).map(dungeon => [normalizeName(dungeon.name), {
        rows: dungeon.rows.map(row => row.squares),
        doorLetters: dungeon.marks.flatMap(mark => mark.door === undefined ? [] : [mark.letter]),
    }]))

    return allNodes.flatMap((node): ImportProblem[] => {
        if (node.type !== 'placeParty') {
            return []
        }
        const map = drawn.get(normalizeName(node.dungeon)) ?? known.get(normalizeName(node.dungeon))

        return map === undefined ? [{ severity: 'error', code: 'unknownDungeon', line: node.sourceLine, subject: node.dungeon }]
            : isFloorSquare(map.rows, map.doorLetters, node.square) ? []
                : [{ severity: 'error', code: 'placePartyNotOnFloor', line: node.sourceLine, subject: node.square }]
    })
}
