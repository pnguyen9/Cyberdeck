import { idsReadBy } from './lists'
import type { Character, ChapterDocument, Expression, InnerList, StageCommand, StoredCondition, StoredNode } from './storyFormat'

/** The stage commands a node gives: a page's, before its text and inside it, or a stage node's. */
export function commandsOf(node: StoredNode): readonly StageCommand[] {
    return node.type === 'page' ? [...node.commandsBefore, ...node.inlineCommands] : node.type === 'stage' ? node.commands : []
}

/**
 * The pictures named by values that a grid's tiles or a street's buildings may show, each with its character: every
 * picture of the node's character, since the values it shows may name any of them. None for other nodes, a grid
 * without a character, or one whose character is not in `characters`.
 */
export function valuePicturesOf(node: StoredNode, characters: readonly Character[]): { character: Character; expression: Expression }[] {
    const characterId = node.type === 'grid' ? node.characterId : node.type === 'choice' ? node.streetCharacterId : undefined
    const character = characterId == null ? undefined : characters.find(candidate => candidate.id === characterId)

    return character?.expressions.map(expression => ({ character, expression })) ?? []
}

/** The texts a page or a choice shows players: the page's, or each option's. None for another node. */
export function textsShownBy(node: StoredNode): string[] {
    return node.type === 'page' ? [node.text] : node.type === 'choice' ? node.options.map(option => option.text) : []
}

/** The lists a block holds: a condition's branches or a loop's body. None for other nodes. */
export function innerListsOf(node: StoredNode): readonly InnerList[] {
    return node.type === 'condition' ? node.branches : node.type === 'loop' ? [node] : []
}

/** The block with each of its lists transformed. Other nodes are returned as they are. */
export function mapInnerLists<Node extends StoredNode>(node: Node, transform: (list: InnerList) => StoredNode[]): Node {
    if (node.type === 'condition') {
        return { ...node, branches: node.branches.map(branch => ({ ...branch, nodes: transform(branch) })) }
    }

    if (node.type === 'loop') {
        return { ...node, nodes: transform(node) }
    }
    return node
}

/**
 * Every node of a story tree, stored or imported, those inside its lists included, in reading order.
 * `listsOf` gives the lists a node holds: a condition's branches, a loop's body.
 */
export function flattenTree<Node>(nodes: readonly Node[], listsOf: (node: Node) => readonly { readonly nodes: readonly Node[] }[]): Node[] {
    return nodes.flatMap(node => [node, ...listsOf(node).flatMap(list => flattenTree(list.nodes, listsOf))])
}

/** Every stored node, those inside branches and loops included, in reading order. */
export function flattenStoredNodes(nodes: readonly StoredNode[]): StoredNode[] {
    return flattenTree(nodes, innerListsOf)
}

/** The decisions and counters a condition tests, by identifier. */
export function testedIdsIn(condition: StoredCondition): string[] {
    switch (condition.type) {
        case 'is':
            return [condition.decisionId]
        case 'counter':
            return condition.otherCounterId === undefined ? [condition.counterId] : [condition.counterId, condition.otherCounterId]
        case 'listItem':
            return [condition.listId, ...idsReadBy(condition.place, condition.value)]
        case 'listSize':
            return condition.otherCounterId === undefined ? [condition.listId] : [condition.listId, condition.otherCounterId]
        case 'remembered':
        case 'endingSeen':
        case 'noFoes':
            return []
        case 'and':
        case 'or':
            return condition.conditions.flatMap(testedIdsIn)
    }
}

/** Every decision and counter some condition of the documents tests, by identifier: the others change nothing of where the story goes. */
export function testedIdsOf(documents: readonly ChapterDocument[]): Set<string> {
    return new Set(documents.flatMap(document => [
        ...(document.condition === undefined ? [] : testedIdsIn(document.condition)),
        ...flattenStoredNodes(document.nodes).flatMap(node => node.type === 'condition'
            ? node.branches.flatMap(branch => branch.condition === null ? [] : testedIdsIn(branch.condition))
            : node.type === 'choice' ? node.options.flatMap(option => option.condition === null ? [] : testedIdsIn(option.condition)) : []),
    ]))
}
