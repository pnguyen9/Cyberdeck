import type { ChapterDocument, StoredDungeon, StoredNode } from '../format/storyFormat'
import { innerListsOf } from '../format/storyNodes'
import { required } from '../shared/required'

/** A list of nodes being played, and the index of the next node to play in it. */
export interface Frame {
    nodes: StoredNode[]
    index: number
    /** The body of a loop: played again from its start once finished. */
    repeats?: boolean
    /**
     * The node that started this scene, whose frame goes on once the scene is over: a play, or a walk whose
     * mark plays it, the walk coming back once the scene is over.
     */
    playId?: string
}

/** Frames advance as nodes are played: stops keep their own copies. Node lists are never modified, so they are shared. */
export function copyFrames(frames: readonly Frame[]): Frame[] {
    return frames.map(frame => ({ ...frame }))
}

/** The frames from `nodes` down to the node, each pointing at the node that leads further down. */
function framesLeadingTo(nodes: StoredNode[], nodeId: string): Frame[] | null {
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

/**
 * The frames down to the last node of the path, through the scenes its plays start: each play is
 * passed, so that the scene comes back after it. A walk is not passed, its mark's scene going back to it.
 * Null when the path no longer leads there.
 */
export function framesAlong(
    chapterNodes: StoredNode[],
    path: readonly string[],
    scenes: ReadonlyMap<string, ChapterDocument>,
    dungeons: readonly StoredDungeon[] = [],
): Frame[] | null {
    let frames = framesLeadingTo(chapterNodes, path[0] ?? '')

    for (const nodeId of path.slice(1)) {
        const playFrame = frames?.at(-1)
        const play = playFrame?.nodes[playFrame.index]
        const sceneFrames = play === undefined ? null : sceneFramesLeadingTo(play, nodeId, scenes, dungeons)

        if (frames === null || playFrame === undefined || play === undefined || sceneFrames === null) {
            return null
        }

        if (play.type === 'play') {
            playFrame.index++
        }
        required(sceneFrames[0]).playId = play.id
        frames = [...frames, ...sceneFrames]
    }
    return frames
}

/** The frames down to a node in the scene a play plays, or in one a walk's marks play. Null when none leads there. */
function sceneFramesLeadingTo(
    node: StoredNode,
    nodeId: string,
    scenes: ReadonlyMap<string, ChapterDocument>,
    dungeons: readonly StoredDungeon[],
): Frame[] | null {
    const sceneIds = node.type === 'play'
        ? [node.sceneId]
        : node.type === 'walk'
            ? (dungeons.find(dungeon => dungeon.id === node.dungeonId)?.marks ?? []).flatMap(mark => mark.sceneId ?? [])
            : []

    for (const sceneId of sceneIds) {
        const scene = scenes.get(sceneId)
        const frames = scene === undefined ? null : framesLeadingTo(scene.nodes, nodeId)

        if (frames !== null) {
            return frames
        }
    }
    return null
}
