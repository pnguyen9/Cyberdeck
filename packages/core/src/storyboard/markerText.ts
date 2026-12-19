import { nameOf } from '../format/names'
import type {
    ProjectDocument,
    StoredAsk,
    StoredAskNumber,
    StoredAskCode,
    StoredBreak,
    StoredCopy,
    StoredCount,
    StoredDefinition,
    StoredDraw,
    StoredEnding,
    StoredGauge,
    StoredGrid,
    StoredListChange,
    StoredObserve,
    StoredPlaceParty,
    StoredPlay,
    StoredRemember,
    StoredSet,
    StoredStage,
    StoredStopWalking,
    StoredTake,
    StoredUnset,
    StoredWalk,
} from '../format/storyFormat'
import {
    describeAskNumber,
    describeAskCode,
    describeWalk,
    describeAssignment,
    describeCopy,
    describeCount,
    describeDefinition,
    describeDraw,
    describeGauge,
    describeGrid,
    describeListNode,
    describeObserve,
    describePlaceParty,
    describeStopWalking,
    describeUnset,
} from './describeNodes'
import { describeStageCommand } from './stageCommandText'
import type { StoryWords } from './storyWords'

/** The nodes the storyboard shows as markers between cards, with the text each marker reads. */
export type MarkerNode =
    | StoredStage
    | StoredSet
    | StoredCount
    | StoredDraw
    | StoredCopy
    | StoredListChange
    | StoredTake
    | StoredGrid
    | StoredAsk
    | StoredAskNumber
    | StoredAskCode
    | StoredWalk
    | StoredStopWalking
    | StoredPlaceParty
    | StoredObserve
    | StoredGauge
    | StoredUnset
    | StoredDefinition
    | StoredEnding
    | StoredRemember
    | StoredBreak
    | StoredPlay

/** What a marker's text reads beside its node. */
export interface MarkerContext {
    project: ProjectDocument
    words: StoryWords
    /** Names of the project's scenes by identifier, for the plays. */
    sceneNames?: ReadonlyMap<string, string>
}

type MarkerOf<Type extends MarkerNode['type']> = Extract<MarkerNode, { type: Type }>

type MarkerText<Type extends MarkerNode['type']> = (node: MarkerOf<Type>, context: MarkerContext) => string

const askText: MarkerText<'ask'> = (node, { project, words }) => {
    const asked = project.askedNames.find(candidate => candidate.id === node.askedNameId)

    return asked === undefined ? '?' : words.askedName(asked.name, asked.defaultName)
}

const MARKER_TEXTS: { [Type in MarkerNode['type']]: MarkerText<Type> } = {
    stage: (node, { project }) => node.commands.map(command => describeStageCommand(command, project)).join(', '),
    set: (node, { project }) => describeAssignment(node.decisionId, node.valueId, project),
    ask: askText,
    count: (node, { project }) => describeCount(node, project),
    askNumber: (node, { project }) => describeAskNumber(node, project),
    askCode: (node, { project }) => describeAskCode(node, project),
    walk: (node, { project, sceneNames }) => describeWalk(node, project, [...sceneNames ?? []].map(([id, title]) => ({ id, title }))),
    stopWalking: node => describeStopWalking(node),
    placeParty: (node, { project }) => describePlaceParty(node, project),
    observe: node => describeObserve(node),
    gauge: (node, { project }) => describeGauge(node, project),
    draw: (node, { project }) => describeDraw(node, project),
    copy: (node, { project }) => describeCopy(node, project),
    list: (node, { project }) => describeListNode(node, project),
    take: (node, { project }) => describeListNode(node, project),
    grid: (node, { project }) => describeGrid(node, project),
    unset: (node, { project, words }) => describeUnset(node.decisionId, node.valueId, project, words),
    ending: (node, { project }) => nameOf(project.endings, node.endingId),
    remember: (node, { project }) => nameOf(project.memories, node.memoryId),
    definition: (node, { project, words }) => describeDefinition(node.kind, node.definedId, project, words),
    break: (_node, { words }) => words.outOfTheLoop,
    play: (node, { sceneNames }) => sceneNames?.get(node.sceneId) ?? '?',
}

export function markerText(node: MarkerNode, context: MarkerContext): string {
    const describe = MARKER_TEXTS[node.type] as MarkerText<MarkerNode['type']>

    return describe(node, context)
}
