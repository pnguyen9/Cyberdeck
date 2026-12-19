import { normalizeName } from '../format/names'
import type { ImportResult } from './importTypes'
import { checkCondition, report, type ReferenceContext } from './referenceContext'

/**
 * The names the marks of dungeons use: the scenes they play, among the project's and the import's, and
 * the decisions and counters their conditions test.
 */
export function checkDungeonReferences(result: ImportResult, context: ReferenceContext, knownScenes: readonly { name: string }[]): void {
    const scenes = new Set([...knownScenes.map(scene => scene.name), ...result.scenes.map(scene => scene.title ?? '')].map(normalizeName))

    for (const mark of (result.dungeons ?? []).flatMap(dungeon => dungeon.marks)) {
        if (mark.play !== undefined && !scenes.has(normalizeName(mark.play))) {
            report(context, 'unknownScene', mark.sourceLine, mark.play)
        }
        checkCondition(context, mark.condition, mark.sourceLine)
        checkCondition(context, mark.lockedUntil, mark.sourceLine)
    }
}
