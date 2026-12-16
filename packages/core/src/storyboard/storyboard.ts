import {
    flattenStoredNodes,
    innerListsOf,
    mapInnerLists,
    type ChapterDocument,
    type ProjectDocument,
    type StoredChoice,
    type StoredConditionNode,
    type StoredLoop,
    type StoredNode,
    type StoredPage,
} from '../format/storyFormat'
import { describeCondition } from './describeCondition'
import { markerText, type MarkerNode } from './markerText'
import type { StoryWords } from './storyWords'
import { required } from '../required'

/**
 * A chapter laid out as the storyboard shows it: one entry after another, read left to right and
 * top to bottom.
 * - Pages and choices are numbered cards.
 * - Pages inside branches carry the branch letters: 12a, 12b, or 12ab when nested. The main line
 *   resumes after the longest branch.
 * - Endings, memories, breaks, plays of scenes, assignments and staging are markers between cards.
 * - A condition opens with its test, opens each further branch with `else`, and closes with an end
 *   entry. A loop does the same.
 *
 * Each entry tells where nodes dropped right after it go: its `slot`.
 */
export type StoryboardEntry =
  | { type: 'card'; id: string; node: StoredPage | StoredChoice; number: string; branch: string; slot: DropSlot }
  | { type: 'marker'; id: string; node: MarkerNode; text: string; branch: string; slot: DropSlot }
  | { type: 'conditionStart'; id: string; node: StoredConditionNode; text: string; branch: string; slot: DropSlot }
  | { type: 'branchStart'; id: string; node: StoredConditionNode; branchIndex: number; text: string; branch: string; slot: DropSlot }
  | { type: 'conditionEnd'; id: string; node: StoredConditionNode; branch: string; slot: DropSlot }
  | { type: 'loopStart'; id: string; node: StoredLoop; branch: string; slot: DropSlot }
  | { type: 'loopEnd'; id: string; node: StoredLoop; branch: string; slot: DropSlot }

/** A position in a list of nodes: the chapter's own (`containerId` null) or a branch's. */
export interface DropSlot {
    containerId: string | null
    index: number
}

export const CHAPTER_START: DropSlot = { containerId: null, index: 0 }

/** The id of the entry opening a condition's branch: the condition's own for its first branch. */
export function branchEntryId(conditionId: string, branchIndex: number, branchId: string): string {
    return branchIndex === 0 ? conditionId : `${conditionId}/${branchId}`
}

/** The id of the entry closing a condition or a loop. */
export function endEntryId(nodeId: string): string {
    return `${nodeId}/end`
}

export interface StoryboardOptions {
    /** Names of the project's scenes by identifier, for the plays. */
    sceneNames?: ReadonlyMap<string, string>
    /** The words around names, in the editor's language. */
    words: StoryWords
}

export function storyboardEntries(chapter: ChapterDocument, project: ProjectDocument, options: StoryboardOptions): StoryboardEntry[] {
    const entries: StoryboardEntry[] = []
    const markerContext = { ...options, project }

    /** Lays out a condition's branches, each from the number before it. Returns the number the longest branch ends on. */
    const layOutCondition = (node: StoredConditionNode, branch: string, previousNumber: number, slot: DropSlot): number => {
        let longest = previousNumber

        for (const [branchIndex, conditionBranch] of node.branches.entries()) {
            const letters = `${branch}${branchLetter(branchIndex)}`
            const branchSlot = { containerId: conditionBranch.id, index: 0 }
            const condition = conditionBranch.condition

            if (branchIndex === 0) {
                const text = condition === null ? 'always' : describeCondition(condition, project)

                entries.push({ type: 'conditionStart', id: node.id, node, text, branch: letters, slot: branchSlot })
            } else {
                const text = condition === null ? 'else' : `else if ${describeCondition(condition, project)}`

                entries.push({
                    type: 'branchStart',
                    id: branchEntryId(node.id, branchIndex, conditionBranch.id),
                    node,
                    branchIndex,
                    text,
                    branch: letters,
                    slot: branchSlot,
                })
            }
            longest = Math.max(longest, layOut(conditionBranch.nodes, conditionBranch.id, letters, previousNumber))
        }
        entries.push({ type: 'conditionEnd', id: endEntryId(node.id), node, branch, slot })
        return longest
    }

    /** Lays out a list of nodes. Returns the number of the last card. */
    const layOut = (nodes: readonly StoredNode[], containerId: string | null, branch: string, previousNumber: number): number => {
        let number = previousNumber

        for (const [index, node] of nodes.entries()) {
            const slot = { containerId, index: index + 1 }

            switch (node.type) {
                case 'page':
                case 'choice':
                    number++
                    entries.push({ type: 'card', id: node.id, node, number: `${String(number)}${branch}`, branch, slot })
                    break
                case 'loop':
                    entries.push({ type: 'loopStart', id: node.id, node, branch, slot: { containerId: node.id, index: 0 } })
                    number = layOut(node.nodes, node.id, branch, number)
                    entries.push({ type: 'loopEnd', id: endEntryId(node.id), node, branch, slot })
                    break
                case 'condition':
                    number = layOutCondition(node, branch, number, slot)
                    break
                default:
                    entries.push({ type: 'marker', id: node.id, node, text: markerText(node, markerContext), branch, slot })
            }
        }
        return number
    }

    layOut(chapter.nodes, null, '', 0)
    return entries
}

/**
 * Moves nodes to a slot, keeping their reading order. Nodes inside a moved condition move with it. A
 * condition cannot go inside itself, and such a move leaves the chapter unchanged.
 */
export function moveNodes(chapter: ChapterDocument, nodeIds: readonly string[], slot: DropSlot, now: string): ChapterDocument {
    const moved = topmostNodes(chapter.nodes, new Set(nodeIds))
    const containerId = slot.containerId

    if (moved.length === 0 || (containerId !== null && moved.some(node => containsContainer(node, containerId)))) {
        return chapter
    }

    // A `[break]` leaves the loop around it: out of every loop, it would have nothing to leave.
    if (hasLooseBreak(moved) && !isListInLoop(chapter.nodes, slot.containerId)) {
        return chapter
    }
    const movedIds = new Set(moved.map(node => node.id))
    const containerNodes = slot.containerId === null ? chapter.nodes : findContainer(chapter.nodes, slot.containerId)

    if (containerNodes === null) {
        return chapter
    }
    const index = slot.index - containerNodes.slice(0, slot.index).filter(node => movedIds.has(node.id)).length
    const withoutMoved = removeFrom(chapter.nodes, movedIds)
    const nodes = slot.containerId === null
        ? [...withoutMoved.slice(0, index), ...moved, ...withoutMoved.slice(index)]
        : insertInto(withoutMoved, slot.containerId, index, moved)

    return { ...chapter, nodes, updatedAt: now }
}

/** Puts nodes at a slot. */
export function insertNodes(chapter: ChapterDocument, slot: DropSlot, nodes: readonly StoredNode[], now: string): ChapterDocument {
    const inserted = slot.containerId === null
        ? [...chapter.nodes.slice(0, slot.index), ...nodes, ...chapter.nodes.slice(slot.index)]
        : insertInto(chapter.nodes, slot.containerId, slot.index, nodes)

    return { ...chapter, nodes: inserted, updatedAt: now }
}

/** Puts nodes in place of one, wherever it is. No nodes removes it. */
export function replaceNode(chapter: ChapterDocument, nodeId: string, replacement: readonly StoredNode[], now: string): ChapterDocument {
    const replaceIn = (nodes: readonly StoredNode[]): StoredNode[] => nodes.flatMap(node => node.id === nodeId
        ? [...replacement]
        : [mapInnerLists(node, list => replaceIn(list.nodes))])

    return { ...chapter, nodes: replaceIn(chapter.nodes), updatedAt: now }
}

/**
 * A branch of a block moved one place towards the start (-1) or the end (1): the first branch played
 * whose condition holds comes first. `[else]`, taken when none holds, stays last. The chapter as it
 * was when the branch cannot move so.
 */
export function moveBranch(chapter: ChapterDocument, conditionId: string, branchId: string, step: -1 | 1, now: string): ChapterDocument {
    const node = flattenStoredNodes(chapter.nodes).find(candidate => candidate.id === conditionId)

    if (node?.type !== 'condition') {
        return chapter
    }
    const from = node.branches.findIndex(branch => branch.id === branchId)
    const to = from + step
    const isElse = (index: number) => node.branches[index]?.condition === null

    if (from === -1 || to < 0 || to >= node.branches.length || isElse(from) || isElse(to)) {
        return chapter
    }
    const branches = [...node.branches]

  ;[branches[from], branches[to]] = [required(branches[to]), required(branches[from])]
    return replaceNode(chapter, conditionId, [{ ...node, branches }], now)
}

export function removeNodes(chapter: ChapterDocument, nodeIds: readonly string[], now: string): ChapterDocument {
    return { ...chapter, nodes: removeFrom(chapter.nodes, new Set(nodeIds)), updatedAt: now }
}

/** Letters of branches: a to z, then aa, ab… for conditions with more branches than letters. */
function branchLetter(index: number): string {
    const letters = 'abcdefghijklmnopqrstuvwxyz'

    return index < letters.length
        ? letters.charAt(index)
        : `${letters.charAt(Math.floor(index / letters.length) - 1)}${letters.charAt(index % letters.length)}`
}

/** Breaks among the nodes, those of their own loops aside. */
function hasLooseBreak(nodes: readonly StoredNode[]): boolean {
    return nodes.some(
        node => node.type === 'break' || (node.type === 'condition' && node.branches.some(branch => hasLooseBreak(branch.nodes))),
    )
}

/** Whether the list of that identifier lies inside a loop. The chapter's own list never does. */
function isListInLoop(nodes: readonly StoredNode[], containerId: string | null): boolean {
    if (containerId === null) {
        return false
    }
    const search = (inner: readonly StoredNode[], insideLoop: boolean): boolean | null => {
        for (const node of inner) {
            for (const list of innerListsOf(node)) {
                const listInLoop = insideLoop || node.type === 'loop'

                if (list.id === containerId) {
                    return listInLoop
                }
                const found = search(list.nodes, listInLoop)

                if (found !== null) {
                    return found
                }
            }
        }
        return null
    }

    return search(nodes, false) ?? false
}

/** The nodes asked for, in reading order, leaving out those inside another one asked for. */
function topmostNodes(nodes: readonly StoredNode[], ids: ReadonlySet<string>): StoredNode[] {
    return nodes.flatMap(node => ids.has(node.id) ? [node] : innerListsOf(node).flatMap(list => topmostNodes(list.nodes, ids)))
}

function containsContainer(node: StoredNode, containerId: string): boolean {
    return innerListsOf(node).some(list => list.id === containerId || list.nodes.some(inner => containsContainer(inner, containerId)))
}

function findContainer(nodes: readonly StoredNode[], containerId: string): readonly StoredNode[] | null {
    for (const node of nodes) {
        for (const list of innerListsOf(node)) {
            if (list.id === containerId) {
                return list.nodes
            }
            const inner = findContainer(list.nodes, containerId)

            if (inner !== null) {
                return inner
            }
        }
    }
    return null
}

function removeFrom(nodes: readonly StoredNode[], ids: ReadonlySet<string>): StoredNode[] {
    return nodes.filter(node => !ids.has(node.id)).map(node => mapInnerLists(node, list => removeFrom(list.nodes, ids)))
}

function insertInto(nodes: readonly StoredNode[], containerId: string, index: number, inserted: readonly StoredNode[]): StoredNode[] {
    return nodes.map(node => mapInnerLists(node, list => list.id === containerId
        ? [...list.nodes.slice(0, index), ...inserted, ...list.nodes.slice(index)]
        : insertInto(list.nodes, containerId, index, inserted)))
}
