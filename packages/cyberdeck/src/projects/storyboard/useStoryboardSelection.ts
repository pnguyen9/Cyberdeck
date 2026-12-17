import { nextTick, watch } from 'vue'
import type { storyboardMessages } from '../../i18n/storyboardMessages'
import type { ShortcutId } from '../../shortcuts/shortcuts'
import type { EditorNavigation } from '../editorNavigation'
import type { EditorPreview } from '../editorPreview'
import { NO_SELECTION, only, rangeTo, toggle } from '../gridSelection'
import { verticalNeighbour } from './boardGeometry'
import type { StoryboardScreen } from './storyboardScreen'
import type { StoryboardBoard } from './useStoryboardBoard'
import type { StoryboardEditing } from './useStoryboardEditing'
import type { StoryboardMoves } from './useStoryboardMoves'

export interface StoryboardSelectionDependencies extends Pick<EditorNavigation, 'storyboardRequest'>, Pick<EditorPreview, 'previewFrom'> {
    board: StoryboardBoard
    editing: StoryboardEditing
    moves: StoryboardMoves
    /** Storyboard requests already answered, so that each is answered once whichever storyboard sees it. */
    answeredRequests: WeakSet<object>
    messages: () => Pick<typeof storyboardMessages.en, 'severalSelected'>
    screen: StoryboardScreen
}

/** The actions of the keyboard that move the focus from stop to stop. */
const FOCUS_STEPS = ['focusPrevious', 'focusNext', 'focusAbove', 'focusBelow', 'focusFirst', 'focusLast'] as const

type FocusStep = typeof FOCUS_STEPS[number]
const isFocusStep = (action: ShortcutId): action is FocusStep => (FOCUS_STEPS as readonly ShortcutId[]).includes(action)

/**
 * Moving around the board and choosing what to work on, by keys and by clicks: the focus, the
 * selection, the levels of the grid, and the requests to come to the board from elsewhere. The
 * keys that change the chapter are passed on to the moves.
 */
export function useStoryboardSelection(dependencies: StoryboardSelectionDependencies) {
    const { storyboardRequest, board, editing, moves, messages, screen } = dependencies
    const { chapter, view, level, gridItems, itemsById, treeEntries, focusedId, selection, anchorId, hint, shownSelection } = board

    /**
     * Moves the focus. With `extend`, the selection runs to there from its anchor, or from where the
     * focus was.
     */
    function focusOn(elementId: string, extend: boolean) {
        const previousId = focusedId.value

        focusedId.value = elementId
        const item = itemsById.value.get(elementId)

        if (extend && item !== undefined && item.element !== null) {
            const anchor = itemsById.value.get(anchorId.value ?? previousId ?? '') ?? null

            selection.value = rangeTo(anchor?.element === null ? null : anchor, item, board.siblingsOf(item.containerId))
            anchorId.value = anchor === null || anchor.element === null ? elementId : anchor.id
        }
        board.scrollToFocus()
    }


    /** Moves the focus to the next stop of the view shown that the action goes to. */
    function stepFocus(action: FocusStep, extend: boolean) {
        const stops = view.value === 'grid' ? gridItems.value.map(item => item.id) : treeEntries.value.map(entry => entry.id)
        const index = stops.indexOf(focusedId.value ?? '')
        const steps: Record<FocusStep, () => string | undefined> = {
            focusPrevious: () => stops[Math.max(0, index - 1)],
            focusNext: () => stops[Math.min(stops.length - 1, index + 1)],
            focusAbove: () => verticalNeighbour(screen.rectOf, focusedId.value, stops, -1),
            focusBelow: () => verticalNeighbour(screen.rectOf, focusedId.value, stops, 1),
            focusFirst: () => stops[0],
            focusLast: () => stops.at(-1),
        }
        // With no focus yet, steps start from the first element. Home and End still go to their end.
        const target = index === -1 && action !== 'focusLast' ? stops[0] : steps[action]()

        if (target !== undefined) {
            focusOn(target, extend && view.value === 'grid')
        }
    }

    /**
     * Runs an action of the storyboard's keys. `extend` means Shift is held, which extends the selection
     * as the focus moves.
     */
    /**
     * Answers an action of the board's keys, `extend` when Shift is held. False for no action and for
     * opening the shortcuts, which the page answers.
     */
    function handleAction(action: ShortcutId | null, extend: boolean): boolean {
        if (action === null || action === 'showShortcuts') {
            return false
        }

        if (isFocusStep(action)) {
            stepFocus(action, extend)
            return true
        }
        hint.value = null

        // The tree is for reading: what selects and moves belongs to the grid.
        if (!runEditAction(action) && view.value === 'grid') {
            runGridAction(action)
        }
        return true
    }

    /** The actions of the grid and the tree alike. False for any other. */
    function runEditAction(action: ShortcutId): boolean {
        switch (action) {
            case 'edit':
                openTarget()
                return true
            case 'addPage':
                editing.startAdding()
                return true
            case 'addBlock':
                editing.startAddingBlock()
                return true
            case 'editBlock':
                if (board.focusedBlock.value !== null) {
                    editing.startEditingBlock(board.focusedBlock.value)
                }
                return true
            case 'previewFromHere':
                previewFocused()
                return true
            case 'undo':
                void moves.undo()
                return true
            default:
                return false
        }
    }

    function runGridAction(action: ShortcutId) {
        const focusedItem = board.focusedItem.value

        switch (action) {
            case 'toggleSelected':
                if (focusedItem?.element != null) {
                    selection.value = toggle(shownSelection.value, focusedItem, board.siblingsOf(focusedItem.containerId))
                    anchorId.value = focusedItem.id
                }
                break
            case 'selectAll': {
                const containerId = (focusedItem ?? gridItems.value[0])?.containerId ?? null

                selection.value = { containerId, ids: board.siblingsOf(containerId).map(item => item.id) }
                break
            }
            case 'moveSelectionBack':
            case 'moveSelectionForward':
                void moves.stepSelection(action === 'moveSelectionBack' ? -1 : 1)
                break
            case 'moveSelectionUp':
            case 'moveSelectionDown':
                void moves.moveSelectionVertically(action === 'moveSelectionUp' ? -1 : 1)
                break
            case 'cut':
                moves.cutSelection()
                break
            case 'paste':
                void moves.paste()
                break
            case 'leave':
                leave()
                break
            case 'remove':
                if (shownSelection.value.ids.length > 0) {
                    void moves.removeSelected()
                }
                break
        }
    }

    /**
     * Enter opens the focused element, where the eyes are, when at most one is selected. When several
     * are selected, it opens nothing.
     */
    function openTarget() {
        if (view.value === 'tree') {
            if (board.focusedEntry.value !== null) {
                editing.startEditing(board.focusedEntry.value)
            }
            return
        }
        const ids = shownSelection.value.ids

        if (ids.length > 1) {
            hint.value = messages().severalSelected(ids.length)
            return
        }
        openElement(focusedId.value ?? ids[0])
    }

    function openElement(elementId: string | null | undefined) {
        const item = itemsById.value.get(elementId ?? '')

        if (item === undefined) {
            return
        }
        focusedId.value = item.id

        if (item.element === null) {
            editing.startAdding()
        } else if (item.element.kind === 'block') {
            showLevel(item.element.id, null)
        } else {
            editing.startEditing(item.element.entry)
        }
    }

    /** Shows the level inside a block, or the chapter's for null, focusing an element of it: its first one by default. */
    function showLevel(targetBlockId: string | null, focusId: string | null) {
        board.blockId.value = targetBlockId
        selection.value = NO_SELECTION
        anchorId.value = null
        focusedId.value = focusId ?? gridItems.value[0]?.id ?? null
        screen.focusBoard()
        board.scrollToFocus()
    }

    /** Up to a level of the path, focusing the block the way down went through. */
    function goTo(targetBlockId: string | null) {
        const pathIds = level.value?.path.map(entry => entry.id) ?? []
        const childIndex = targetBlockId === null ? 0 : pathIds.indexOf(targetBlockId) + 1

        showLevel(targetBlockId, pathIds[childIndex] ?? null)
    }

    /**
     * Escape lets go of the selection. With no selection, it leaves the block. At the chapter's level,
     * it forgets what was cut.
     */
    function leave() {
        if (shownSelection.value.ids.length > 0) {
            selection.value = NO_SELECTION
        } else if (level.value !== null && level.value.path.length > 0) {
            goTo(level.value.path.at(-2)?.id ?? null)
        } else if (!moves.forgetCut()) {
            editing.goUpToStory()
        }
    }

    /**
     * Moves the focus between the board and the page edited. From elsewhere, it goes to the board, on
     * the selection, or on the first element when nothing is selected. From the page edited, it goes to
     * that page's card. From the board, it goes back into the page edited.
     */
    function goToBoard() {
        if (board.isStoryLevel.value || chapter.value === null) {
            screen.focusStoryLevel()
            return
        }
        const place = screen.focusPlace()
        const isInEditor = editing.editing.value !== null && place === 'editor'

        if (editing.editing.value !== null && place === 'board') {
            board.isPanelShown.value = true
            void nextTick(() => screen.focusEditor())
            return
        }
        screen.focusBoard()

        if (isInEditor) {
            if (editing.editingId.value !== null) {
                board.reveal(editing.editingId.value)
            } else {
                board.scrollToFocus()
            }
            return
        }
        const selectedId = shownSelection.value.ids[0]

        if (selectedId !== undefined) {
            focusedId.value = selectedId
            board.scrollToFocus()
            return
        }

        if (view.value === 'tree') {
            focusedId.value = treeEntries.value.find(entry => entry.type === 'card' || entry.type === 'marker')?.id ?? null
        } else {
            const first = gridItems.value.find(item => item.element !== null) ?? gridItems.value[0]

            focusedId.value = first?.id ?? null

            if (first !== undefined && first.element !== null) {
                selection.value = only(first)
                anchorId.value = first.id
            }
        }
        board.scrollToFocus()
    }

    // A request made from another tab is already there when the storyboard appears: it is answered then, and only once.
    watch(storyboardRequest, request => {
        if (request === null || dependencies.answeredRequests.has(request)) {
            return
        }
        dependencies.answeredRequests.add(request)
        // Answered once the board is drawn.
        void nextTick(() => {
            if (request.kind === 'goToBoard') {
                goToBoard()
            } else if (request.kind === 'togglePanel') {
                togglePanel()
            } else if (request.nodeId !== undefined) {
                screen.focusBoard()
                board.reveal(request.nodeId)
            }
        })
    }, { immediate: true })

    /** Shows the panel beside the board, or hides it. */
    function togglePanel() {
        board.isPanelShown.value = !board.isPanelShown.value
    }

    /** Pages and choices can be played from. The preview finds a way there. */
    function previewFocused() {
        const entry = board.focusedEntry.value

        if (entry?.type === 'card' && chapter.value !== null) {
            void dependencies.previewFrom(chapter.value.id, entry.node.id)
        }
    }

    /** A click on an element: Shift selects up to it from the anchor, Ctrl or Cmd toggles it, alone it becomes the selection. */
    function pick(elementId: string, keys: { extend: boolean; toggle: boolean }) {
        screen.focusBoard()
        board.isPanelShown.value = true
        hint.value = null
        focusedId.value = elementId
        const item = itemsById.value.get(elementId)

        if (view.value === 'tree' || item === undefined || item.element === null) {
            return
        }

        if (keys.extend) {
            selection.value = rangeTo(itemsById.value.get(anchorId.value ?? '') ?? null, item, board.siblingsOf(item.containerId))
            return
        }
        selection.value = keys.toggle ? toggle(shownSelection.value, item, board.siblingsOf(item.containerId)) : only(item)
        anchorId.value = elementId
    }

    return {
        handleAction,
        togglePanel,
        openElement,
        goTo,
        goToBoard,
        previewFocused,
        pick,
    }
}
