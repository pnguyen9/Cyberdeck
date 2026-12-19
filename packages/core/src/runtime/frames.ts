import type { ChapterDocument, StoredDungeon, StoredNode } from '../format/storyFormat'
import { innerListsOf } from '../format/storyNodes'
import { required } from '../shared/required'
import type { DungeonStates } from './dungeonWalk'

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
 * passed, so that the scene comes back after it. A walk is not passed, its mark's scene going back to it,
 * unless the party is no longer in it (`isWalkOver`): a scene stopped it.
 * Null when the path no longer leads there.
 */
export function framesAlong(
    chapterNodes: StoredNode[],
    path: readonly string[],
    scenes: ReadonlyMap<string, ChapterDocument>,
    dungeons: readonly StoredDungeon[] = [],
    isWalkOver: (walkId: string) => boolean = () => false,
): Frame[] | null {
    let frames = framesLeadingTo(chapterNodes, path[0] ?? '')

    for (const nodeId of path.slice(1)) {
        const playFrame = frames?.at(-1)
        const play = playFrame?.nodes[playFrame.index]
        const sceneFrames = play === undefined ? null : sceneFramesLeadingTo(play, nodeId, scenes, dungeons)

        if (frames === null || playFrame === undefined || play === undefined || sceneFrames === null) {
            return null
        }

        if (play.type === 'play' || play.type === 'observe' || (play.type === 'walk' && isWalkOver(play.id))) {
            playFrame.index++
        }
        required(sceneFrames[0]).playId = play.id
        frames = [...frames, ...sceneFrames]
    }
    return frames
}

/** The frames down to a node in the scene a play plays, or in one a walk's marks or steps play. Null when none leads there. */
function sceneFramesLeadingTo(
    node: StoredNode,
    nodeId: string,
    scenes: ReadonlyMap<string, ChapterDocument>,
    dungeons: readonly StoredDungeon[],
): Frame[] | null {
    const sceneIds = node.type === 'play'
        ? [node.sceneId]
        : node.type === 'walk'
            ? walkSceneIds(dungeons.find(dungeon => dungeon.id === node.dungeonId), node.menuSceneId)
            : node.type === 'observe' ? observedSceneIds(dungeons) : []

    for (const sceneId of sceneIds) {
        const scene = scenes.get(sceneId)
        const frames = scene === undefined ? null : framesLeadingTo(scene.nodes, nodeId)

        if (frames !== null) {
            return frames
        }
    }
    return null
}

/** The scenes an `[observe]` may play: those of every dungeon's marks played only when observed. */
function observedSceneIds(dungeons: readonly StoredDungeon[]): string[] {
    return dungeons.flatMap(dungeon => dungeon.marks.flatMap(mark => mark.observed === true && mark.sceneId !== undefined ? [mark.sceneId] : []))
}

/** The index of the frame of the innermost scene a walk plays, among the walks the parties are in. -1 outside a walk. */
function walkSceneIndex(frames: readonly Frame[], parties: DungeonStates): number {
    const walkIds = new Set(Object.values(parties).flatMap(party => party.walkId ?? []))

    return frames.findLastIndex(frame => frame.playId !== undefined && walkIds.has(frame.playId))
}

/** The innermost walk whose scene is playing, among the walks the parties are in: its identifier, or null outside a walk. */
export function walkPlaying(frames: readonly Frame[], parties: DungeonStates = {}): string | null {
    const sceneIndex = walkSceneIndex(frames, parties)

    return sceneIndex < 1 ? null : frames[sceneIndex]?.playId ?? null
}

/**
 * `[stop walking]`: the innermost walk whose scene is playing, among the walks the parties are in, is passed, so that once
 * the scene is over the story goes on after it. Its identifier, or null outside a walk.
 */
export function passWalkPlaying(frames: readonly Frame[], parties: DungeonStates = {}): string | null {
    const sceneIndex = walkSceneIndex(frames, parties)
    const walkFrame = frames[sceneIndex - 1]

    if (walkFrame === undefined) {
        return null
    }
    walkFrame.index++
    return frames[sceneIndex]?.playId ?? null
}

/** Plays a scene an `[observe]` plays, as a `[play]` would: the scene it was in goes on once it is over. */
export function playObservedScene(frames: Frame[], scene: ChapterDocument | undefined, observeId: string) {
    if (scene !== undefined) {
        frames.push({ nodes: scene.nodes, index: 0, playId: observeId })
    }
}

/** The scenes a walk of a dungeon may play: its marks', then its every step's, then its Menu button's. */
function walkSceneIds(dungeon: StoredDungeon | undefined, menuSceneId: string | undefined): string[] {
    const played = [...dungeon?.marks ?? [], ...dungeon?.everyStep === undefined ? [] : [dungeon.everyStep]].flatMap(playing => playing.sceneId ?? [])

    return menuSceneId === undefined ? played : [...played, menuSceneId]
}

/**
 * Plays a scene a walk plays, a mark's or its Menu button's: the walk, just passed, is played again once the scene is
 * over. Nothing happens for a scene missing from the story.
 */
export function playWalkScene(frames: Frame[], scene: ChapterDocument | undefined, walkId: string) {
    if (scene !== undefined) {
        required(frames.at(-1)).index--
        frames.push({ nodes: scene.nodes, index: 0, playId: walkId })
    }
}
