import { describeStageCommand, flattenStoredNodes, indexNames, type ChapterDocument, type ProjectDocument } from '@cyberdeck/core'
import type { storyboardMessages } from '../../i18n/storyboardMessages'
import type { AddPlace, BlockElement, EditableEntry } from './useStoryboardBoard'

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
 * The decisions, counters and memories the cards on screen use: the whole chapter's, or those inside
 * the block given. A chapter's own `[only if]` counts at its level.
 */
export function namesInView(chapter: ChapterDocument, project: ProjectDocument, blockId: string | null) {
    const block = blockId === null ? undefined : flattenStoredNodes(chapter.nodes).find(node => node.id === blockId)
    const nodeIds = new Set(flattenStoredNodes(block === undefined ? chapter.nodes : [block]).map(node => node.id))

    return indexNames(project, [chapter])
        .filter(name => name.kind === 'decision' || name.kind === 'counter' || name.kind === 'memory')
        .map(name => ({ name, uses: name.uses.filter(entry => entry.nodeId === null ? block === undefined : nodeIds.has(entry.nodeId)) }))
        .filter(entry => entry.uses.length > 0)
}

/** The pages and choices of a branch of a block, inside its own blocks too. */
export function branchPageCount(lane: BlockElement['branches'][number], block: BlockElement): number {
    const branch = block.node.type === 'condition' ? block.node.branches.find(candidate => candidate.id === lane.containerId) : block.node

    return branch === undefined ? 0 : flattenStoredNodes(branch.nodes).filter(node => node.type === 'page' || node.type === 'choice').length
}

/** The panel's button adding a page, worded for where the page goes. */
export function addPageLabel(place: AddPlace, words: Pick<typeof storyboardMessages.en, 'writeFirstPage' | 'writePageHere' | 'addPageAfter'>): string {
    const labels: Record<AddPlace, string> = {
        firstPage: words.writeFirstPage,
        emptySlot: words.writePageHere,
        afterFocus: words.addPageAfter,
    }

    return labels[place]
}
