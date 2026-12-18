import type { ChapterDocument } from './storyFormat'
import { flattenStoredNodes } from './storyNodes'

/** Whether the story draws numbers, `[set: X = random 1 6]`: only then do its saves keep the seed. */
export function drawsNumbers(documents: readonly ChapterDocument[]): boolean {
    return documents.some(document =>
        flattenStoredNodes(document.nodes).some(node => (node.type === 'count' && node.operation === 'random') || node.type === 'draw'))
}
