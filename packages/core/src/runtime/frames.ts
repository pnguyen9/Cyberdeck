import { innerListsOf, type StoredNode } from '../format/storyFormat'
import { required } from '../required'

/** A list of nodes being played, and the index of the next node to play in it. */
export interface Frame {
  nodes: StoredNode[]
  index: number
  /** The body of a loop: played again from its start once finished. */
  repeats?: boolean
  /** The play node that started this scene, whose frame goes on once the scene is over. */
  playId?: string
}

/** Frames advance as nodes are played: stops keep their own copies. Node lists are never modified, so they are shared. */
export function copyFrames(frames: readonly Frame[]): Frame[] {
  return frames.map(frame => ({ ...frame }))
}

/** The frames from `nodes` down to the node, each pointing at the node that leads further down. */
export function framesLeadingTo(nodes: StoredNode[], nodeId: string): Frame[] | null {
  for (const [index, node] of nodes.entries()) {
    if (node.id === nodeId) {
      return [{ nodes, index }]
    }
    for (const list of innerListsOf(node)) {
      const innerFrames = framesLeadingTo(list.nodes, nodeId)
      if (innerFrames !== null) {
        const [listFrame, ...deeperFrames] = innerFrames
        return [
          { nodes, index: index + 1 },
          { ...required(listFrame), ...(node.type === 'loop' ? { repeats: true } : {}) },
          ...deeperFrames,
        ]
      }
    }
  }
  return null
}
