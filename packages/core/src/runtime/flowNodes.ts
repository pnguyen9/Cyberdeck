import type {
    ChapterDocument,
    StoredBreak,
    StoredCondition,
    StoredConditionNode,
    StoredLoop,
    StoredNode,
    StoredPlay,
} from '../format/storyFormat'
import type { Frame } from './frames'

/** A node that leads the story through other nodes: a condition's branch, a loop, a break out of it, a scene played. */
export type FlowNode = StoredConditionNode | StoredLoop | StoredBreak | StoredPlay

const FLOW_NODE_TYPES: ReadonlySet<StoredNode['type']> = new Set(['condition', 'loop', 'break', 'play'])

export function isFlowNode(node: StoredNode): node is FlowNode {
    return FLOW_NODE_TYPES.has(node.type)
}

/** What a flow node reads: whether a condition holds now, and the story's scenes. */
export interface FlowContext {
    holds: (condition: StoredCondition) => boolean
    scenes: ReadonlyMap<string, ChapterDocument>
}

/** Follows a flow node: pushes the frame of the nodes it leads into, or drops the frames a break leaves. */
export function followFlowNode(frames: Frame[], node: FlowNode, context: FlowContext) {
    switch (node.type) {
        case 'condition': {
            const branch = node.branches.find(candidate => candidate.condition === null || context.holds(candidate.condition))

            if (branch !== undefined) {
                frames.push({ nodes: branch.nodes, index: 0 })
            }
            break
        }
        case 'loop':
            frames.push({ nodes: node.nodes, index: 0, repeats: true })
            break
        case 'break': {
            // The import refuses a break outside any loop, a loop of the scene playing included: one would do nothing.
            const loopFrameIndex = frames.findLastIndex(candidate => candidate.repeats === true)

            if (loopFrameIndex > frames.findLastIndex(candidate => candidate.playId !== undefined)) {
                frames.length = loopFrameIndex
            }
            break
        }
        case 'play': {
            const scene = context.scenes.get(node.sceneId)

            if (scene !== undefined) {
                frames.push({ nodes: scene.nodes, index: 0, playId: node.id })
            }
            break
        }
    }
}
