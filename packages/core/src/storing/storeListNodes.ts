import type { StoredNode } from '../format/storyFormat'
import type { ListAddNode, ShuffleNode, SortMembersNode, SortNode, TakeNode, UnsetNode } from '../importer/importTypes'
import type { ImportRegistries } from './importRegistries'

export function storeListAddNode(node: ListAddNode, id: string, { reading }: ImportRegistries): StoredNode {
    return { type: 'list', id, listId: reading.lists.find(node.list).id, change: { type: 'add', value: reading.listValue(node.value) } }
}

export function storeShuffleNode(node: ShuffleNode, id: string, { reading }: ImportRegistries): StoredNode {
    return { type: 'list', id, listId: reading.lists.find(node.list).id, change: { type: 'shuffle' } }
}

/** `[sort: …]`: a list given the places of another, ordered by the numbers they hold. */
export function storeSortNode(node: SortNode, id: string, { reading }: ImportRegistries): StoredNode {
    return {
        type: 'list',
        id,
        listId: reading.lists.find(node.list).id,
        change: { type: 'places', fromListId: reading.lists.find(node.from).id, order: node.order },
    }
}

/** `[sort: … = members of the party]`: a list given the names of the party's members, in the party's order. */
export function storeSortMembersNode(node: SortMembersNode, id: string, { reading }: ImportRegistries): StoredNode {
    return { type: 'list', id, listId: reading.lists.find(node.list).id, change: { type: 'members' } }
}

/** `[take: …]`: an item taken from one end of a list into a decision or a counter. */
export function storeTakeNode(node: TakeNode, id: string, { reading, decisions, counters }: ImportRegistries): StoredNode {
    return {
        type: 'take',
        id,
        listId: reading.lists.find(node.list).id,
        end: node.end,
        into: decisions.has(node.into)
            ? { type: 'decision', decisionId: decisions.find(node.into).id }
            : { type: 'counter', counterId: counters.find(node.into).id },
    }
}

/** `[unset: …]`: a list emptied, or a decision cleared of one value or of all. */
export function storeUnsetNode(node: UnsetNode, id: string, { reading, decisions }: ImportRegistries): StoredNode {
    if (reading.lists.get(node.decision) !== undefined) {
        return { type: 'list', id, listId: reading.lists.find(node.decision).id, change: { type: 'clear' } }
    }
    const decision = decisions.find(node.decision)

    return {
        type: 'unset',
        id,
        decisionId: decision.id,
        valueId: node.value === null ? null : decisions.findValue(decision, node.value).id,
    }
}
