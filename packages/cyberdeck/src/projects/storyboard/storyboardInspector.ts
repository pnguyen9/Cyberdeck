import { describeStageCommand, flattenStoredNodes, indexNames, type ChapterDocument, type ProjectDocument, type StoredCondition } from '@cyberdeck/core'
import { isWrittenAsTag, markerKindOf } from './markerKind'
import type { ShortcutId } from '../../shortcuts/shortcuts'
import type { AddPlace, BlockElement, EditableEntry } from './storyboardTypes'
import type { Messages } from '../../i18n/messages'

/** The staging of a page, as the panel lists it: its commands before, then those inside its text with the words they follow. */
export function stagingOf(
    entry: EditableEntry,
    project: ProjectDocument,
    inlineStaging: (command: string, before: string) => string,
): string[] {
    if (entry.type !== 'card' || entry.node.type !== 'page') {
        return []
    }
    const page = entry.node

    return [
        ...page.commandsBefore.map(command => describeStageCommand(command, project)),
        ...page.inlineCommands.map(command =>
            inlineStaging(describeStageCommand(command, project), page.text.slice(Math.max(0, command.offset - 24), command.offset))),
    ]
}

/**
 * The decisions, counters, memories and dungeons the cards on screen use: the whole chapter's, or those inside
 * the block given. A chapter's own `[only if]` counts at its level.
 */
export function namesInView(chapter: ChapterDocument, project: ProjectDocument, blockId: string | null) {
    const block = blockId === null ? undefined : flattenStoredNodes(chapter.nodes).find(node => node.id === blockId)
    const nodeIds = new Set(flattenStoredNodes(block === undefined ? chapter.nodes : [block]).map(node => node.id))

    return indexNames(project, [chapter])
        .filter(name => name.kind === 'decision' || name.kind === 'counter' || name.kind === 'memory' || name.kind === 'dungeon')
        .map(name => ({ name, uses: name.uses.filter(entry => entry.nodeId === null ? block === undefined : nodeIds.has(entry.nodeId)) }))
        .filter(entry => entry.uses.length > 0)
}

/** The pages and choices of a branch of a block, inside its own blocks too. */
function branchPageCount(lane: BlockElement['branches'][number], block: BlockElement): number {
    const branch = block.node.type === 'condition' ? block.node.branches.find(candidate => candidate.id === lane.containerId) : block.node

    return branch === undefined ? 0 : flattenStoredNodes(branch.nodes).filter(node => node.type === 'page' || node.type === 'choice').length
}

/** The panel's button adding a page, worded for where the page goes. */
export function addPageLabel(place: AddPlace, words: Pick<Messages['storyboard'], 'writeFirstPage' | 'writePageHere' | 'addPageAfter'>): string {
    const labels: Record<AddPlace, string> = {
        firstPage: words.writeFirstPage,
        emptySlot: words.writePageHere,
        afterFocus: words.addPageAfter,
    }

    return labels[place]
}

/** A choice's option as the panel lists it: its text and value, then when it is offered and whether time running out picks it. */
export interface InspectorOption {
    id: string
    line: string
    condition: string | null
    timeout: string | null
}

/** What the panel shows of the focus, worded, when no edit is open. */
export type InspectorContent =
    | { kind: 'page', heading: string, speaker: string | null, text: string, staging: string[] }
    | { kind: 'choice', heading: string, timeToPick: string | null, options: InspectorOption[] }
    | { kind: 'definition', text: string, nodeId: string }
    | { kind: 'play', line: string, sceneId: string }
    | { kind: 'loop', heading: string, isEndless: boolean, how: string }
    | { kind: 'condition', heading: string, branches: { key: string, line: string }[], endingNote: string | null, how: string }
    | { kind: 'note', line: string }

/** What the panel is showing: the entry or block focused, or an empty slot of the grid. */
export interface InspectorFocus {
    focusedEntry: EditableEntry | null
    focusedBlock: BlockElement | null
    isEmptySlot: boolean
}

/** What the panel writes in place of identifiers: speakers, decisions, values, conditions and a page's staging. */
export interface InspectorLabels {
    speakerName: (speakerId: string | null) => string | null
    decisionName: (decisionId: string) => string
    valueName: (decisionId: string, valueId: string) => string
    conditionText: (condition: StoredCondition) => string
    stagingOf: (entry: EditableEntry) => string[]
}

/** The words, names and keys the panel's content is written with. */
export interface InspectorWording {
    words: Pick<
        Messages['storyboard'],
        'pageHeading' | 'choiceHeading' | 'timeToPick' | 'offeredOnlyIf' | 'whenTimeRunsOut' | 'marker' | 'markerKinds'
        | 'loopHeading' | 'blockHeading' | 'branchPages' | 'everyRouteEndsInside' | 'someRoutesEndInside' | 'blockHow'
        | 'emptyBranch' | 'selectACard'
    >
    pageCount: (count: number) => string
    labels: InspectorLabels
    keysOf: (actionId: ShortcutId) => string
}

function entryContent(entry: EditableEntry, wording: InspectorWording): InspectorContent {
    const { words, labels } = wording

    if (entry.type === 'card') {
        const { node } = entry

        if (node.type === 'page') {
            return {
                kind: 'page',
                heading: words.pageHeading({ number: entry.number, kind: node.kind }),
                speaker: labels.speakerName(node.speakerId),
                text: node.text,
                staging: labels.stagingOf(entry),
            }
        }
        return {
            kind: 'choice',
            heading: words.choiceHeading({ number: entry.number, decision: labels.decisionName(node.decisionId) }),
            timeToPick: node.timeLimitMs === undefined ? null : words.timeToPick({ seconds: node.timeLimitMs / 1000 }),
            options: node.options.map(option => ({
                id: option.id,
                line: `${option.text} → ${labels.valueName(node.decisionId, option.valueId)}`,
                condition: option.condition === null ? null : words.offeredOnlyIf({ condition: labels.conditionText(option.condition) }),
                timeout: option.timeout === true ? words.whenTimeRunsOut : null,
            })),
        }
    }
    const { node } = entry

    if (node.type === 'definition') {
        return { kind: 'definition', text: entry.text, nodeId: node.id }
    }

    // An unset says what it takes away, `Clues: no more Key`: its kind would only say it twice.
    if (node.type === 'unset') {
        return { kind: 'note', line: entry.text }
    }
    const kind = markerKindOf(node)
    const line = isWrittenAsTag(kind) ? entry.text : words.marker({ kind: words.markerKinds[kind], text: entry.text })

    return node.type === 'play' ? { kind: 'play', line, sceneId: node.sceneId } : { kind: 'note', line }
}

function blockContent(block: BlockElement, wording: InspectorWording): InspectorContent {
    const { words, pageCount, keysOf } = wording
    const pages = pageCount(block.pageCount)
    const how = words.blockHow({ open: keysOf('edit'), edit: keysOf('editBlock'), move: keysOf('moveSelectionForward'), remove: keysOf('remove') })

    if (block.node.type === 'loop') {
        return { kind: 'loop', heading: words.loopHeading({ numbers: block.numbers, pages }), isEndless: block.isEndless, how }
    }
    const someEnd = block.endingRouteCount > 0 ? words.someRoutesEndInside({ count: block.endingRouteCount, total: block.branches.length }) : null

    return {
        kind: 'condition',
        heading: words.blockHeading({ numbers: block.numbers, pages }),
        branches: block.branches.map(lane => ({
            key: lane.containerId ?? '',
            line: words.branchPages({ branch: lane.text ?? '', pages: pageCount(branchPageCount(lane, block)) }),
        })),
        endingNote: block.allRoutesEnd ? words.everyRouteEndsInside : someEnd,
        how,
    }
}

/** What the panel shows of the focus: an entry, else a block, else the empty slot's note or the invitation to select a card. */
export function inspectorContent(focus: InspectorFocus, wording: InspectorWording): InspectorContent {
    if (focus.focusedEntry !== null) {
        return entryContent(focus.focusedEntry, wording)
    }

    if (focus.focusedBlock !== null) {
        return blockContent(focus.focusedBlock, wording)
    }
    return { kind: 'note', line: focus.isEmptySlot ? wording.words.emptyBranch : wording.words.selectACard }
}
