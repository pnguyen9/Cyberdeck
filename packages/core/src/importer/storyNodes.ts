import { placeholdersIn } from '../format/textValues'
import type { StoryNode } from './importTypes'

/** Every node, including those inside condition branches and loops, in reading order. */
export function flattenNodes(nodes: StoryNode[]): StoryNode[] {
    return nodes.flatMap(node => node.type === 'condition'
        ? [node, ...node.branches.flatMap(branch => flattenNodes(branch.nodes))]
        : node.type === 'loop' ? [node, ...flattenNodes(node.nodes)] : [node])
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
