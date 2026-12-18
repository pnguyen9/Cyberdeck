import { branchEntryId, endEntryId, TAG_KEYWORDS, type StoredCondition, type StoredNode, type StoryboardEntry } from '@cyberdeck/core'
import { MARKER_SYMBOLS } from '../session/markerSymbols'
import { optionsLine, stagingCount, type CardWords } from './cardText'
import type { Messages } from '../../i18n/messages'

/** What closes a block or a loop in the tree, as its tag does in the text. */
const BLOCK_END_TEXT = `◆ ${TAG_KEYWORDS.end}`

/** How an entry of the tree is marked: focused, selected, open in the panel, never reached. */
export interface TreeStateClasses {
    focused: boolean
    selected: boolean
    editing: boolean
    unreachable: boolean
}

/** Where the focus, the selection and the edit are, and the entries no path reaches. */
export interface TreeState {
    focusedId: string | null
    selectedIds: ReadonlySet<string>
    editingId: string | null
    unreachableIds: ReadonlySet<string>
}

/** The names, conditions and colours the tree writes in place of identifiers. */
export interface TreeLabels {
    speakerName: (speakerId: string | null) => string | null
    decisionName: (decisionId: string) => string
    conditionText: (condition: StoredCondition) => string
    branchColor: (branch: string) => string | undefined
}

export type TreeWords = CardWords & Pick<Messages['storyboard'], 'choiceOf' | 'loopUntilBreak' | 'backToStart' | 'nothing'>

/** An entry a reader can pick: its id, its colour and how it is marked. */
interface TreeEntry {
    id: string
    colour: string | undefined
    classes: TreeStateClasses
}

/** The rows a branch or a loop holds, one level deeper, and what it reads when it holds none. */
interface TreeLevel {
    rows: TreeRow[]
    /** Null when the level holds rows. */
    empty: string | null
}

/** A branch of a condition: the entry opening it, worded, and the rows it holds. */
export interface TreeBranch extends TreeEntry, TreeLevel {
    key: string
    header: string
}

/** The entry closing a block or a loop: its id, how it is marked and what it reads. */
interface TreeBlockEnd {
    endId: string
    endClasses: TreeStateClasses
    endText: string
}

/** A node of the tree as it is drawn. Blocks and loops hold rows one level deeper, and close on their end entry. */
export type TreeRow =
    | TreeEntry & TreeBlockEnd & TreeLevel & { kind: 'loop', header: string }
    | TreeBlockEnd & { kind: 'condition', id: string, branches: TreeBranch[] }
    | TreeEntry & { kind: 'page', number: string, speaker: string | null, text: string, staging: number }
    | TreeEntry & { kind: 'choice', number: string, speaker: string, line: string }
    | TreeEntry & { kind: 'marker', symbol: string | undefined, text: string }

export interface TreeSources {
    entriesById: ReadonlyMap<string, StoryboardEntry>
    state: TreeState
    labels: TreeLabels
    words: TreeWords
}

function stateClasses(entryId: string, state: TreeState): TreeStateClasses {
    return {
        focused: entryId === state.focusedId,
        selected: state.selectedIds.has(entryId),
        editing: entryId === state.editingId,
        unreachable: state.unreachableIds.has(entryId),
    }
}

/** The rows of the tree, each worded from the storyboard's entries, so numbers and texts match the grid's. */
export function treeRows(nodes: readonly StoredNode[], sources: TreeSources): TreeRow[] {
    const { entriesById, state, labels, words } = sources
    const textOf = (entryId: string) => {
        const entry = entriesById.get(entryId)

        return entry !== undefined && 'text' in entry ? entry.text : ''
    }
    const numberOf = (entryId: string) => {
        const entry = entriesById.get(entryId)

        return entry?.type === 'card' ? entry.number : ''
    }
    const entryOf = (entryId: string): TreeEntry => ({
        id: entryId,
        colour: labels.branchColor(entriesById.get(entryId)?.branch ?? ''),
        classes: stateClasses(entryId, state),
    })

    const endOf = (nodeId: string, endText: string): TreeBlockEnd => {
        const endId = endEntryId(nodeId)

        return { endId, endClasses: stateClasses(endId, state), endText }
    }
    const levelOf = (levelNodes: readonly StoredNode[]): TreeLevel => ({
        rows: treeRows(levelNodes, sources),
        empty: levelNodes.length > 0 ? null : words.nothing,
    })

    return nodes.map((node): TreeRow => {
        switch (node.type) {
            case 'loop':
                return { kind: 'loop', ...entryOf(node.id), ...endOf(node.id, words.backToStart), ...levelOf(node.nodes), header: words.loopUntilBreak }
            case 'condition':
                return {
                    kind: 'condition',
                    id: node.id,
                    ...endOf(node.id, BLOCK_END_TEXT),
                    branches: node.branches.map((branch, branchIndex) => {
                        const entryId = branchEntryId(node.id, branchIndex, branch.id)

                        return {
                            ...entryOf(entryId),
                            key: branch.id,
                            header: branchIndex === 0 ? `◆ if ${textOf(node.id)}` : textOf(entryId),
                            ...levelOf(branch.nodes),
                        }
                    }),
                }
            case 'page':
                return {
                    kind: 'page',
                    ...entryOf(node.id),
                    number: numberOf(node.id),
                    speaker: labels.speakerName(node.speakerId),
                    text: node.text,
                    staging: stagingCount(node),
                }
            case 'choice':
                return {
                    kind: 'choice',
                    ...entryOf(node.id),
                    number: numberOf(node.id),
                    speaker: words.choiceOf({ decision: labels.decisionName(node.decisionId) }),
                    line: optionsLine(node.options, labels.conditionText, words),
                }
            default:
                return { kind: 'marker', ...entryOf(node.id), symbol: MARKER_SYMBOLS[node.type], text: textOf(node.id) }
        }
    })
}
