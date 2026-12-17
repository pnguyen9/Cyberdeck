import { flattenTree } from '../format/storyNodes'
import { placeholdersIn } from '../format/textValues'
import type { StoryNode } from './importTypes'

/** Every node, including those inside condition branches and loops, in reading order. */
export function flattenNodes(nodes: readonly StoryNode[]): StoryNode[] {
    return flattenTree(nodes, node => node.type === 'condition' ? node.branches : node.type === 'loop' ? [node] : [])
}

/** The names an imported node shows with `{…}`: in a page and its speaker, an option, a grid's caption. */
export function placeholdersOfNode(node: StoryNode): string[] {
    const texts =
        node.type === 'page'
            ? [node.text, node.speaker ?? '']
            : node.type === 'choice'
                ? node.options.map(option => option.text)
                : node.type === 'grid'
                    ? [node.caption ?? '']
                    : node.type === 'gauge'
                        ? [node.shown?.label ?? '']
                        : []

    return texts.flatMap(placeholdersIn)
}
