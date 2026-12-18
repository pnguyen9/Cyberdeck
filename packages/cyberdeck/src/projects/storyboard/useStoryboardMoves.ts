import {
    flattenStoredNodes,
    locateNode,
    moveBranch,
    moveNodes,
    removeNodes,
    stepNodes,
    type ChapterDocument,
    type DropSlot,
} from '@cyberdeck/core'
import { computed, readonly, ref, watch } from 'vue'
import type { ShortcutId } from '../../shortcuts/shortcuts'
import type { EditorNavigation } from '../session/editorNavigation'
import type { ProjectModel } from '../session/projectModel'
import { emptyLaneId, NO_SELECTION, only } from '../session/gridSelection'
import type { OpenProject } from '../session/openProject'
import { verticalNeighbour } from './boardGeometry'
import type { ScreenRect, StoryboardScreen } from './storyboardScreen'
import type { StoryboardBoard } from './useStoryboardBoard'
import type { StoryboardEditing } from './useStoryboardEditing'
import type { Messages } from '../../i18n/messages'

/** The storyboard's messages that word what is dragged, and what moving, cutting, removing and undoing did. */
export type StoryboardMovesMessages = Pick<
    Messages['storyboard'],
    'cut' | 'draggedEntries' | 'nothingMoved' | 'removed' | 'movedToDefinitions' | 'unsavedBeforeMoving' | 'unsavedBeforeRemoving'
    | 'unsavedBeforeUndoing'
> & Pick<Messages['common'], 'undone' | 'undoneLast'>

export interface StoryboardMovesDependencies
    extends Pick<ProjectModel, 'act' | 'documents'>, Pick<EditorNavigation, 'showStoryboardChapter'> {
    board: StoryboardBoard
    editing: Pick<StoryboardEditing, 'isEditChanged' | 'settleEdit'>
    open: Pick<OpenProject, 'replaceChapter' | 'undo' | 'canUndo' | 'moveToDefinitions'>
    now: () => Date
    messages: () => StoryboardMovesMessages
    /** The first keys of an action, as the hints show them. */
    keysOf: (actionId: ShortcutId) => string
    screen: Pick<StoryboardScreen, 'rectOf'>
}

/** Where a drag would put the nodes: before or after an element, or at the start of an empty branch. */
export interface DropTarget {
    elementId: string
    side: 'before' | 'after'
}

export type StoryboardMoves = ReturnType<typeof useStoryboardMoves>

/**
 * What changes the chapter shown from the board: moving the selection by keys, cutting and pasting,
 * dragging, removing and undoing. A change waits for the edit open to be settled first.
 */
export function useStoryboardMoves(dependencies: StoryboardMovesDependencies) {
    const { act, open, documents, showStoryboardChapter, board, editing, now, messages, screen } = dependencies
    const { chapter, level, gridItems, itemsById, focusedId, selection, anchorId, hintWording, shownSelection } = board

    /** Nodes cut, waiting for Ctrl+V to put them after the focused element, at any level of the chapter. */
    const cutIds = ref<readonly string[]>([])
    const cutIdSet = computed(() => new Set(cutIds.value))
    const dropTarget = ref<DropTarget | null>(null)
    const isDragging = ref(false)

    watch(() => chapter.value?.id, () => {
        cutIds.value = []
    }, { immediate: true })

    /**
     * Applies a move to the chapter shown, then follows the nodes moved. False when the move changes
     * nothing.
     */
    async function applyMove(
        nodeIds: readonly string[],
        transform: (current: ChapterDocument, changedAt: string) => ChapterDocument,
        successMessage?: () => string,
    ): Promise<boolean> {
        const current = chapter.value

        if (current === null || nodeIds.length === 0) {
            return false
        }

        if (editing.isEditChanged.value) {
            editing.settleEdit(() => messages().unsavedBeforeMoving, () => void applyMove(nodeIds, transform, successMessage))
            return false
        }
        const moved = transform(current, now().toISOString())

        if (moved === current) {
            return false
        }

        if (!await act(() => open.replaceChapter(moved), successMessage)) {
            return false
        }
        board.follow(nodeIds)
        return true
    }

    const moveTo = (nodeIds: readonly string[], slot: DropSlot, successMessage?: () => string) =>
        applyMove(nodeIds, (current, changedAt) => moveNodes(current, nodeIds, slot, changedAt), successMessage)

    /** One place back or forth. Past the start or end of a branch, out of the block. */
    async function stepSelection(direction: -1 | 1) {
        const ids = shownSelection.value.ids

        await applyMove(ids, (current, changedAt) => stepNodes(current, ids, direction, changedAt))
    }

    /** To the place of the element in the row above or below, which may be in the next branch. */
    async function moveSelectionVertically(direction: -1 | 1) {
        const { containerId, ids } = shownSelection.value
        const targetId = verticalNeighbour(
            screen.rectOf,
            direction === 1 ? ids.at(-1) : ids[0],
            gridItems.value.filter(item => !ids.includes(item.id)).map(item => item.id),
            direction,
        )
        const target = itemsById.value.get(targetId ?? '')

        if (target === undefined) {
            return
        }
        const index = target.element === null ? 0 : target.index + (direction === 1 && target.containerId === containerId ? 1 : 0)

        await moveTo(ids, { containerId: target.containerId, index })
    }

    function cutSelection() {
        const ids = shownSelection.value.ids

        if (ids.length === 0) {
            return
        }
        cutIds.value = ids
        selection.value = NO_SELECTION
        hintWording.value = () => messages().cut({ count: ids.length, pasteKeys: dependencies.keysOf('paste') })
    }

    async function paste() {
        const ids = cutIds.value

        if (ids.length === 0) {
            return
        }

        if (await moveTo(ids, board.slotAfterFocus())) {
            cutIds.value = []
        } else {
            hintWording.value = () => messages().nothingMoved
        }
    }

    async function removeSelected() {
        if (editing.isEditChanged.value) {
            editing.settleEdit(() => messages().unsavedBeforeRemoving, () => void removeSelected())
            return
        }
        const { ids } = shownSelection.value
        const first = itemsById.value.get(ids[0] ?? '')
        const count = ids.length
        const current = chapter.value

        if (first === undefined || current === null) {
            return
        }
        // Definitions removed stay declared, in the project's definitions.
        const selectedNodes = flattenStoredNodes(current.nodes).filter(node => ids.includes(node.id))
        const definitionCount = flattenStoredNodes(selectedNodes).filter(node => node.type === 'definition').length

        await act(() => open.replaceChapter(removeNodes(current, ids, now().toISOString())), () => messages().removed({ count, definitionCount }))
        selection.value = NO_SELECTION
        const lane = gridItems.value.filter(item => item.containerId === first.containerId)

        focusedId.value = (lane.find(item => item.element === null || item.index >= first.index) ?? lane.at(-1))?.id ?? null
        board.scrollToFocus()
    }

    async function moveToDefinitions(nodeId: string) {
        const current = chapter.value

        if (current !== null) {
            await act(() => open.moveToDefinitions(current.id, nodeId), () => messages().movedToDefinitions)
        }
    }

    async function moveBranchFromGraph(documentId: string, conditionId: string, branchId: string, step: -1 | 1) {
        const document = documents.value.find(candidate => candidate.id === documentId)

        if (document !== undefined) {
            await act(() => open.replaceChapter(moveBranch(document, conditionId, branchId, step, now().toISOString())))
        }
    }

    async function undo() {
        if (editing.isEditChanged.value) {
            editing.settleEdit(() => messages().unsavedBeforeUndoing, () => void undo())
            return
        }
        let canUndoMore = false

        await act(async () => {
            const chapterId = await open.undo()

            canUndoMore = open.canUndo

            if (chapterId !== null) {
                showStoryboardChapter(chapterId)
            }
        }, () => canUndoMore ? messages().undone : messages().undoneLast)
    }

    /** Forgets the nodes cut. False when none were. */
    function forgetCut(): boolean {
        if (cutIds.value.length === 0) {
            return false
        }
        cutIds.value = []
        return true
    }

    /**
     * Starts dragging the selection, or the element alone when it is not selected. Returns the label
     * of what is dragged, or null when nothing is.
     */
    function startDrag(elementId: string): string | null {
        const item = itemsById.value.get(elementId)

        if (item === undefined || item.element === null) {
            return null
        }

        if (!board.selectedIds.value.has(elementId)) {
            selection.value = only(item)
            anchorId.value = elementId
        }
        focusedId.value = elementId
        isDragging.value = true
        return messages().draggedEntries({ count: shownSelection.value.ids.length })
    }

    /** Over an element: the nodes would go on the side of it the pointer is on. */
    function dragOver(elementId: string, pointerX: number, rect: Pick<ScreenRect, 'left' | 'width'>) {
        if (!isDragging.value) {
            return
        }
        dropTarget.value = { elementId, side: pointerX < rect.left + rect.width / 2 ? 'before' : 'after' }
    }

    /**
     * Over the empty end of a list, nodes go after its last element. Outside every list, they go after
     * the last list's last element.
     */
    function dragOverLane(laneIndex: number | null) {
        if (!isDragging.value || level.value === null) {
            return
        }
        const lane = level.value.lanes[laneIndex ?? level.value.lanes.length - 1]

        if (lane !== undefined) {
            const last = lane.elements.at(-1)

            dropTarget.value =
                last === undefined ? { elementId: emptyLaneId(lane.containerId), side: 'before' } : { elementId: last.id, side: 'after' }
        }
    }

    async function drop() {
        const target = dropTarget.value

        endDrag()
        const item = itemsById.value.get(target?.elementId ?? '')

        if (target === null || item === undefined) {
            return
        }
        const index = item.element === null ? 0 : item.index + (target.side === 'after' ? 1 : 0)

        await moveTo(shownSelection.value.ids, { containerId: item.containerId, index })
    }

    /**
     * Dropped on an entry of the path, null for the chapter's: the nodes go out to that level, right after the block
     * they came out of. The last entry is the level shown, where nothing moves.
     */
    async function dropOnPath(entryIndex: number | null) {
        const path = level.value?.path ?? []
        const passedIndex = entryIndex === null ? 0 : entryIndex + 1

        if (passedIndex >= path.length) {
            return
        }
        endDrag()
        const passedBlock = path[passedIndex]
        const place = passedBlock === undefined || chapter.value === null ? null : locateNode(chapter.value, passedBlock.id)

        if (place !== null) {
            await moveTo(shownSelection.value.ids, { containerId: place.containerId, index: place.index + 1 })
        }
    }

    function endDrag() {
        isDragging.value = false
        dropTarget.value = null
    }

    return {
        cutIds: readonly(cutIds),
        cutIdSet,
        dropTarget: readonly(dropTarget),
        stepSelection,
        moveSelectionVertically,
        cutSelection,
        paste,
        forgetCut,
        removeSelected,
        moveToDefinitions,
        moveBranchFromGraph,
        undo,
        startDrag,
        dragOver,
        dragOverLane,
        drop,
        dropOnPath,
        endDrag,
    }
}
