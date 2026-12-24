import { normalizeName } from '../format/names'
import { required } from '../shared/required'
import { CODE_VALUES } from '../format/codes'
import type { StoredNode } from '../format/storyFormat'
import type {
    AskCodeNode,
    ChoiceNode,
    ConditionNode,
    DefinitionNode,
    ObserveNode,
    PageNode,
    PlacePartyNode,
    PlayNode,
    StopWalkingNode,
    StoryNode,
    WalkNode,
} from '../importer/importTypes'
import type { NodeStoring } from './importRegistries'
import { stageCommandOf } from './stageOfImport'
import { storeCondition } from './storeCondition'
import { storeAddNode, storeAskNumberNode, storeGaugeNode, storeGridNode } from './storeCountNodes'
import { storeListAddNode, storeShuffleNode, storeSortMembersNode, storeSortNode, storeTakeNode, storeUnsetNode } from './storeListNodes'
import { storeSetNode } from './storeSetNode'

/** The import's nodes as stored, each with a new identifier, naming what they use by identifier. */
export function storeNodes(nodes: readonly StoryNode[], storing: NodeStoring): StoredNode[] {
    return nodes.map(node => storeNode(node, storing))
}

function storeNode(node: StoryNode, storing: NodeStoring): StoredNode {
    const id = storing.environment.createId()

    switch (node.type) {
        case 'page':
            return storePageNode(node, id, storing)
        case 'stage':
            return { type: 'stage', id, commands: node.directives.map(directive => stageCommandOf(directive, storing.stage)) }
        case 'choice':
            return storeChoiceNode(node, id, storing)
        case 'condition':
            return storeConditionNode(node, id, storing)
        case 'loop':
            return { type: 'loop', id, nodes: storeNodes(node.nodes, storing) }
        case 'break':
            return { type: 'break', id }
        case 'play':
            return storePlayNode(node, id, storing)
        case 'set':
            return storeSetNode(node, id, storing)
        case 'ask':
            return { type: 'ask', id, askedNameId: storing.askedNames.find(node.name).id }
        case 'grid':
            return storeGridNode(node, id, storing)
        case 'listAdd':
            return storeListAddNode(node, id, storing)
        case 'shuffle':
            return storeShuffleNode(node, id, storing)
        case 'sort':
            return storeSortNode(node, id, storing)
        case 'sortMembers':
            return storeSortMembersNode(node, id, storing)
        case 'take':
            return storeTakeNode(node, id, storing)
        case 'askNumber':
            return storeAskNumberNode(node, id, storing)
        case 'askCode':
            return storeAskCodeNode(node, id, storing)
        case 'walk':
        case 'stopWalking':
        case 'observe':
        case 'placeParty':
            return storeWalkingNode(node, id, storing)
        case 'gauge':
            return storeGaugeNode(node, id, storing)
        case 'add':
            return storeAddNode(node, id, storing)
        case 'unset':
            return storeUnsetNode(node, id, storing)
        case 'definition':
            return { type: 'definition', id, kind: node.kind, definedId: definedIdOf(node, storing) }
        case 'ending':
            return { type: 'ending', id, endingId: storing.endings.idOf(node.name) }
        case 'remember':
            return {
                type: 'remember',
                id,
                memoryId: storing.memories.idOf(node.name),
                ...(node.forget === true ? { forget: true as const } : {}),
            }
    }
}

/** A page: its speaker, its directives as commands, and its styled spans. */
function storePageNode(node: PageNode, id: string, { stage, styles }: NodeStoring): StoredNode {
    return {
        type: 'page',
        id,
        kind: node.kind,
        speakerId: node.speaker === null ? null : stage.character(node.speaker).id,
        text: node.text,
        commandsBefore: node.directivesBefore.map(directive => stageCommandOf(directive, stage)),
        inlineCommands: node.inlineDirectives.map(directive => ({ offset: directive.offset, ...stageCommandOf(directive, stage) })),
        ...(node.styles === undefined
            ? {}
            : { styles: node.styles.map(span => ({ start: span.start, end: span.end, styleId: styles.idOf(span.style) })) }),
    }
}

/** A choice: its decision, each option with the value it sets and the condition it shows under, and a street's pictures. */
function storeChoiceNode(node: ChoiceNode, id: string, storing: NodeStoring): StoredNode {
    const { decisions, environment } = storing
    const decision = decisions.find(node.decision)

    return {
        type: 'choice',
        id,
        decisionId: decision.id,
        options: node.options.map(option => ({
            id: environment.createId(),
            text: option.text,
            valueId: decisions.findValue(decision, option.value).id,
            condition: option.condition === undefined ? null : storeCondition(option.condition, storing),
            ...(option.timeout === true ? { timeout: true as const } : {}),
            ...(option.cancel === true ? { cancel: true as const } : {}),
        })),
        ...(node.timeLimitMs === undefined ? {} : { timeLimitMs: node.timeLimitMs }),
        ...(node.below === true ? { below: true as const } : {}),
        ...(node.buttonsStay === true ? { buttonsStay: true as const } : {}),
        ...(node.street === undefined ? {} : { streetCharacterId: storing.stage.character(node.street).id }),
        ...(node.onCards === undefined ? {} : { onCards: node.onCards }),
    }
}

/** `[ask code: …]`: its decision with the values a code gives, and the answers as written. */
function storeAskCodeNode(node: AskCodeNode, id: string, { decisions }: NodeStoring): StoredNode {
    const decision = decisions.find(node.decision)

    return {
        type: 'askCode',
        id,
        decisionId: decision.id,
        ...(node.shownAs === undefined ? {} : { shownAs: node.shownAs }),
        rightValueId: decisions.findValue(decision, CODE_VALUES.right).id,
        wrongValueId: decisions.findValue(decision, CODE_VALUES.wrong).id,
        answers: node.answers,
        ...(node.exact ? { exact: true as const } : {}),
    }
}

function storeConditionNode(node: ConditionNode, id: string, storing: NodeStoring): StoredNode {
    return {
        type: 'condition',
        id,
        branches: node.branches.map(branch => ({
            id: storing.environment.createId(),
            condition: branch.condition === null ? null : storeCondition(branch.condition, storing),
            nodes: storeNodes(branch.nodes, storing),
        })),
    }
}

/** `[play: …]`: the scene it plays, which may be written further down. */
function storePlayNode(node: PlayNode, id: string, { sceneIds }: NodeStoring): StoredNode {
    const sceneId = sceneIds.get(normalizeName(node.scene))

    if (sceneId === undefined) {
        throw new Error(`Unknown scene "${node.scene}": check the import with checkReferences before storing it`)
    }
    return { type: 'play', id, sceneId }
}

/** What a definition defines: a decision, a counter or a style. */
function definedIdOf(node: DefinitionNode, { decisions, counters, styles }: NodeStoring): string {
    switch (node.kind) {
        case 'decision':
            return decisions.find(node.name).id
        case 'counter':
            return counters.find(node.name).id
        default:
            return styles.idOf(node.name)
    }
}

/** A node of walks: a walk, and what a scene moves the party with or observes. */
function storeWalkingNode(node: WalkNode | StopWalkingNode | ObserveNode | PlacePartyNode, id: string, storing: NodeStoring): StoredNode {
    const dungeonId = (dungeon: string) => required(storing.dungeonIds.get(normalizeName(dungeon)), `dungeon ${dungeon}`)

    switch (node.type) {
        case 'walk':
            return {
                type: 'walk',
                id,
                dungeonId: dungeonId(node.dungeon),
                ...(node.from === undefined ? {} : { from: node.from }),
                ...(node.menu === undefined ? {} : { menuSceneId: required(storing.sceneIds.get(normalizeName(node.menu)), `scene ${node.menu}`) }),
            }
        case 'stopWalking':
            return { type: 'stopWalking', id, value: node.value }
        case 'observe':
            return { type: 'observe', id, ...(node.otherwise === undefined ? {} : { otherwise: node.otherwise }) }
        case 'placeParty':
            return {
                type: 'placeParty',
                id,
                dungeonId: dungeonId(node.dungeon),
                square: node.square,
                ...(node.facing === undefined ? {} : { facing: node.facing }),
            }
    }
}
