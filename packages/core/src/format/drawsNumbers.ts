import type { ChapterDocument, ProjectDocument, StoredNode } from './storyFormat'
import { flattenStoredNodes } from './storyNodes'

/**
 * Whether the story draws numbers, `[set: X = random 1 6]`, in its documents or on its dungeons' every step: only then do
 * its saves keep the seed.
 */
export function drawsNumbers(documents: readonly ChapterDocument[], project: Pick<ProjectDocument, 'dungeons'>): boolean {
    const draws = (node: StoredNode) => (node.type === 'count' && node.operation === 'random') || node.type === 'draw'

    return documents.some(document => flattenStoredNodes(document.nodes).some(draws))
        || (project.dungeons ?? []).some(dungeon => dungeon.everyStep?.changes.some(draws) === true)
}
