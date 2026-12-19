import type { ChapterDocument, ProjectDocument, StoredCondition, StoredNode } from '../format/storyFormat'
import { flattenStoredNodes } from '../format/storyNodes'

/** The decisions with their values, the counters, lists and styles a project defines, asked about by identifier. */
interface KnownDefinitions {
    decision: (decisionId: string) => boolean
    value: (decisionId: string, valueId: string | null) => boolean
    counter: (counterId: string) => boolean
    list: (listId: string) => boolean
    style: (styleId: string) => boolean
    condition: (condition: StoredCondition | null | undefined) => boolean
}

type NodeOf<Type extends StoredNode['type']> = Extract<StoredNode, { type: Type }>

type KnowsNode<Type extends StoredNode['type']> = (node: NodeOf<Type>, known: KnownDefinitions) => boolean

const knowsListNode = (node: { listId: string }, known: KnownDefinitions) => known.list(node.listId)

/** Whether a node refers only to known definitions, for the node types that refer to any. */
const KNOWN_NODES: { [Type in StoredNode['type']]?: KnowsNode<Type> } = {
    choice: (node, known) => node.options.every(option => known.value(node.decisionId, option.valueId) && known.condition(option.condition)),
    set: (node, known) => known.value(node.decisionId, node.valueId),
    unset: (node, known) => known.decision(node.decisionId) && (node.valueId === null || known.value(node.decisionId, node.valueId)),
    count: (node, known) => known.counter(node.counterId),
    copy: (node, known) => known.decision(node.decisionId) && known.decision(node.fromDecisionId),
    list: (node, known) => known.list(node.listId) && (node.change.type !== 'places' || known.list(node.change.fromListId)),
    take: knowsListNode,
    grid: knowsListNode,
    draw: (node, known) => known.decision(node.decisionId) && (node.notInDecisionId === null || known.decision(node.notInDecisionId)),
    gauge: (node, known) => (node.counterId === null || known.counter(node.counterId))
        && (node.shown?.maximum.type !== 'counter' || known.counter(node.shown.maximum.counterId)),
    askNumber: (node, known) => known.counter(node.counterId)
        && [node.minimum, node.maximum].every(bound => bound?.type !== 'counter' || known.counter(bound.counterId)),
    askCode: (node, known) => known.value(node.decisionId, node.rightValueId) && known.value(node.decisionId, node.wrongValueId),
    condition: (node, known) => node.branches.every(branch => known.condition(branch.condition)),
    definition: (node, known) => node.kind === 'decision'
        ? known.decision(node.definedId)
        : node.kind === 'counter' ? known.counter(node.definedId) : known.style(node.definedId),
    page: (node, known) => (node.styles ?? []).every(span => known.style(span.styleId)),
}

function knownDefinitionsOf(project: ProjectDocument): KnownDefinitions {
    const valueIds = new Map(project.decisions.map(decision => [decision.id, new Set(decision.values.map(value => value.id))]))
    const counterIds = new Set(project.counters.map(counter => counter.id))
    const styleIds = new Set(project.styles.map(style => style.id))
    const known: KnownDefinitions = {
        decision: decisionId => valueIds.has(decisionId),
        value: (decisionId, valueId) => valueIds.get(decisionId)?.has(valueId ?? '') ?? false,
        counter: counterId => counterIds.has(counterId),
        list: listId => (project.lists ?? []).some(list => list.id === listId),
        style: styleId => styleIds.has(styleId),
        condition: condition => {
            if (condition === null || condition === undefined) {
                return true
            }
            return condition.type === 'is' ? known.value(condition.decisionId, condition.valueId)
                : condition.type === 'counter' ? known.counter(condition.counterId)
                    : condition.type === 'and' || condition.type === 'or' ? condition.conditions.every(known.condition)
                        : true
        },
    }

    return known
}

/**
 * Whether every decision, value, counter and style a chapter refers to is still in the project: an older
 * version of a chapter, kept for undoing, may use one removed since.
 */
export function refersOnlyToKnownDefinitions(chapter: ChapterDocument, project: ProjectDocument): boolean {
    const known = knownDefinitionsOf(project)

    return known.condition(chapter.condition) && flattenStoredNodes(chapter.nodes).every(node => {
        const knowsNode = KNOWN_NODES[node.type] as KnowsNode<StoredNode['type']> | undefined

        return knowsNode === undefined || knowsNode(node, known)
    })
}
