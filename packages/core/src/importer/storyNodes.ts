import { flattenTree } from '../format/storyNodes'
import { placeholdersIn } from '../format/textValues'
import type { ImportResult, StoryNode } from './importTypes'

/** Every node, including those inside condition branches and loops, in reading order. */
export function flattenNodes(nodes: readonly StoryNode[]): StoryNode[] {
    return flattenTree(nodes, node => node.type === 'condition' ? node.branches : node.type === 'loop' ? [node] : [])
}

/** Every node of an import, those inside blocks included, then the changes its dungeons make on every step. */
export function importedNodesOf(result: Pick<ImportResult, 'chapters' | 'scenes' | 'dungeons'>): StoryNode[] {
    return [
        ...[...result.chapters, ...result.scenes].flatMap(chapter => flattenNodes(chapter.nodes)),
        ...(result.dungeons ?? []).flatMap(dungeon => dungeon.everyStep?.changes ?? []),
    ]
}

/** The names an imported node shows with `{…}`: in a page and its speaker, an option, a grid's caption. */
export function placeholdersOfNode(node: StoryNode): string[] {
    return textsOfNode(node).flatMap(placeholdersIn)
}

/** The texts an imported node shows, where `{…}` may stand: a page and its speaker, its options, a grid's caption, a gauge's name. */
export function textsOfNode(node: StoryNode): string[] {
    return node.type === 'page'
        ? [node.text, node.speaker ?? '']
        : node.type === 'choice'
            ? node.options.map(option => option.text)
            : node.type === 'grid'
                ? [node.caption ?? '']
                : node.type === 'gauge'
                    ? [node.shown?.label ?? '']
                    : []
}
