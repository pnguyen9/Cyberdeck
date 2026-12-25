import {
    flattenNodes,
    flattenStoredNodes,
    knownNamesForEdit,
    nodesText,
    previewNodeEdit,
    type ImportProblem,
    type NodeEditTarget,
    type PageLayout,
    type StoredNode,
    type StoryWords,
} from '@cyberdeck/core'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { vocabularyOf, withNewBranch } from '../../editing/tagText'
import type { EditorNavigation } from '../session/editorNavigation'
import type { ProjectModel } from '../session/projectModel'
import type { OpenProject } from '../session/openProject'
import type { ProblemLine } from '../session/problemLines'
import type { StoryboardScreen } from './storyboardScreen'
import { useStoryboardTextView } from './useStoryboardTextView'
import type { BlockElement, EditableEntry, StoryboardView } from './storyboardTypes'
import type { StoryboardBoard } from './useStoryboardBoard'
import type { Messages } from '../../i18n/messages'

/** The storyboard's messages that word editing: what is saved, and what is asked before changes are left. */
export type StoryboardEditingMessages = Pick<
    Messages['storyboard'],
    'pagesAdded' | 'pageSaved' | 'cardGone' | 'closeWithoutSaving' | 'unsavedText' | 'unsavedPage' | 'newPages' | 'edit'
>

export interface StoryboardEditingDependencies
    extends Pick<ProjectModel, 'act' | 'project' | 'scenes' | 'documents' | 'language'>, Pick<EditorNavigation, 'showStoryboardChapter'> {
    board: StoryboardBoard
    open: Pick<OpenProject, 'editNodes'>
    words: () => StoryWords
    layout: PageLayout
    messages: () => StoryboardEditingMessages
    describeProblem: (problem: ImportProblem) => string
    screen: Pick<StoryboardScreen, 'focusBoard' | 'focusEditor'>
}

/** A new block after the focus, as text to complete: an `[if]` and its `[else]`, ready for the condition. */
export const NEW_BLOCK = '[if: ]\n\n[else]\n\n[end]'

export type StoryboardEditing = ReturnType<typeof useStoryboardEditing>

/**
 * Pages, blocks and the Text view edited as text, saved or dropped: nothing written is ever thrown
 * away unasked. Whatever would leave changes, another card, view or chapter, asks first.
 */
export function useStoryboardEditing(dependencies: StoryboardEditingDependencies) {
    const { act, open, project, scenes, documents, language, showStoryboardChapter, board, layout, words, messages, screen } = dependencies
    const { chapter, view, isPanelShown, isStoryLevel, hintWording } = board

    /**
     * A page or marker being edited as text, or new pages being written at a slot. It stays in the
     * chapter it was opened in, whatever the board shows meanwhile. Comparing with `original` tells
     * whether the text changed.
     */
    const editing = ref<{ chapterId: string; target: NodeEditTarget; text: string; original: string } | null>(null)
    const isEditChanged = computed(() => editing.value !== null && editing.value.text !== editing.value.original)
    /** The panel's heading over the text open: new pages being written at a slot, or an edit. */
    const editingHeading = computed(() => editing.value?.target.type === 'insert' ? messages().newPages : messages().edit)
    const editingId = computed(() => editing.value?.target.type === 'replace' ? editing.value.target.nodeId : null)
    /** What waits for the author to save or drop the changes of the edit open, its question worded each time it is shown. */
    const asked = shallowRef<{ question: () => string; run: () => void } | null>(null)
    const pending = computed(() => asked.value === null ? null : { question: asked.value.question(), run: asked.value.run })
    const vocabulary = computed(() => vocabularyOf(project.value, scenes.value, documents.value))
    /** The project's names as the edit may use them: worked out once for each edit, not on every key typed. */
    const editKnownNames = computed(() =>
        editing.value === null
            ? null
            : knownNamesForEdit(project.value, documents.value, editing.value.chapterId, editing.value.target, words()))
    const editPreview = computed(() =>
        editing.value === null || editKnownNames.value === null
            ? null
            : previewNodeEdit(
                editing.value.text, 
                project.value, 
                documents.value, 
                editing.value.chapterId, 
                editing.value.target, 
                layout,
                words(), 
                editKnownNames.value
            ))
    /** The problems of the text open, worded, each with its severity. */
    const editProblems = computed((): Pick<ProblemLine, 'severity' | 'text'>[] =>
        (editPreview.value?.problems ?? []).map(problem => ({ severity: problem.severity, text: dependencies.describeProblem(problem) })))
    const editPageCount = computed(() =>
        editPreview.value?.result.chapters.flatMap(written => flattenNodes(written.nodes)).filter(node => node.type === 'page').length ?? 0)
    const canSaveEdit = computed(() =>
        editPreview.value !== null
        && !editPreview.value.hasErrors
        && (editing.value?.target.type === 'replace' || editing.value?.text.trim() !== ''))

    const textOf = (nodes: readonly StoredNode[]) => nodesText(project.value, nodes, scenes.value, language.value)
    const focusEditorSoon = () => void nextTick(() => screen.focusEditor())

    /**
     * Runs at once when the open edit has no changes. Otherwise asks first, and the answer comes from
     * the panel.
     */
    function settleEdit(question: () => string, run: () => void) {
        if (!isEditChanged.value) {
            run()
            return
        }
        asked.value = { question, run }
        isPanelShown.value = true

        // The question sits beside the page edited, which only the grid and the tree show.
        if (view.value === 'graph') {
            view.value = 'grid'
        }
    }

    /** The question asked before leaving changes: of the page open, or of the Text view's text, as they stand now. */
    function unsavedQuestion(): () => string {
        const isOfText = editing.value?.target.type === 'whole' || view.value === 'text'

        return () => isOfText ? messages().unsavedText : messages().unsavedPage
    }

    /** Another tab or leaving the project: asked about the changes open, as moving to another card is. */
    function askBeforeLeaving(proceed: () => void) {
        settleEdit(unsavedQuestion(), proceed)
    }

    function openEdit(target: NodeEditTarget, text: string) {
        const current = chapter.value

        if (current === null) {
            return
        }
        asked.value = null
        editing.value = { chapterId: current.id, target, text, original: text }
        isPanelShown.value = true
        focusEditorSoon()
    }

    /** A card's text, or a block's own, its conditions and branches with the pages in them, edited as a page is. */
    function startEditingNode(node: StoredNode) {
        if (editingId.value === node.id) {
            focusEditorSoon()
            return
        }
        settleEdit(unsavedQuestion(), () => openEdit({ type: 'replace', nodeId: node.id }, textOf([node])))
    }

    const startEditing = (entry: EditableEntry) => startEditingNode(entry.node)
    const startEditingBlock = (block: BlockElement) => startEditingNode(block.node)

    function startAdding() {
        settleEdit(unsavedQuestion(), () => openEdit({ type: 'insert', slot: board.slotAfterFocus() }, ''))
    }

    function startAddingBlock() {
        settleEdit(unsavedQuestion(), () => openEdit({ type: 'insert', slot: board.slotAfterFocus() }, NEW_BLOCK))
    }

    async function saveEdit(): Promise<boolean> {
        const current = editing.value
        const preview = editPreview.value

        if (current === null || preview === null || !canSaveEdit.value) {
            return false
        }
        const { chapterId } = current
        let nodeIds: string[] = []
        const pageCount = editPageCount.value
        const message = current.target.type === 'insert' ? () => messages().pagesAdded({ count: pageCount }) : () => messages().pageSaved

        if (await act(async () => {
            nodeIds = await open.editNodes(chapterId, preview, current.target)
        }, message)) {
            closeEdit()
            board.follow(nodeIds)
            return true
        }
        return false
    }

    /** Closes the edit, back on the board, on the card that was edited. */
    function closeEdit(editedId = editingId.value) {
        editing.value = null
        asked.value = null
        isPanelShown.value = false
        screen.focusBoard()

        if (editedId !== null) {
            board.reveal(editedId)
        }
    }

    function cancelEdit() {
        const editedId = editingId.value

        settleEdit(() => messages().closeWithoutSaving, () => closeEdit(editedId))
    }

    async function answerSave() {
        const waiting = asked.value

        if (waiting !== null && await saveEdit()) {
            waiting.run()
        }
    }

    function answerDiscard() {
        const waiting = asked.value

        editing.value = null
        asked.value = null
        waiting?.run()

        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- the action run may have started editing
        if (editing.value === null) {
            screen.focusBoard()
        }
    }

    function answerKeepEditing() {
        asked.value = null
        focusEditorSoon()
    }

    /**
     * An edit without changes closes when its card is gone, removed or undone. An edit with changes
     * keeps them, to be saved as new pages.
     */
    watch(documents, current => {
        const edited = editing.value

        if (edited === null || edited.target.type !== 'replace') {
            return
        }
        const nodeId = edited.target.nodeId
        const document = current.find(candidate => candidate.id === edited.chapterId)

        if (document === undefined || !flattenStoredNodes(document.nodes).some(node => node.id === nodeId)) {
            if (isEditChanged.value) {
                hintWording.value = () => messages().cardGone
                const slot = board.slotAfterFocus()

                editing.value = { ...edited, chapterId: chapter.value?.id ?? edited.chapterId, target: { type: 'insert', slot } }
            } else {
                editing.value = null
            }
        }
    })

    function pickChapter(chosenId: string) {
        settleEdit(unsavedQuestion(), () => {
            editing.value = null
            showStoryboardChapter(chosenId)
        })
    }

    /** Switches views. Leaving the Text view with changes asks first, as closing an edited page does. */
    function showView(next: StoryboardView) {
        if (next === view.value) {
            return
        }
        settleEdit(unsavedQuestion(), () => {
            editing.value = null
            asked.value = null
            view.value = next
        })
    }

    const { revertText } = useStoryboardTextView({ board, editing, openEdit, textOf })

    function goUpToStory() {
        settleEdit(unsavedQuestion(), () => {
            editing.value = null
            isPanelShown.value = false
            isStoryLevel.value = true
        })
    }

    function openFromStory(documentId: string) {
        showStoryboardChapter(documentId)
        isStoryLevel.value = false
        // Over the cards in a narrow window, the panel would hide what was opened.
        isPanelShown.value = false
        void nextTick(() => screen.focusBoard())
    }

    /** From the graph to the card in the grid, the chapter or scene it is in opened. */
    function openFromGraph(documentId: string, nodeId: string | null) {
        settleEdit(unsavedQuestion(), () => {
            editing.value = null
            showStoryboardChapter(documentId)
            view.value = 'grid'
            void nextTick(() => {
                screen.focusBoard()

                if (nodeId !== null) {
                    board.reveal(nodeId)
                }
            })
        })
    }

    /** The node's text, edited in the grid with something added to it: a branch, an option. */
    function editFromGraph(documentId: string, nodeId: string, withAddition: (text: string) => string) {
        const document = documents.value.find(candidate => candidate.id === documentId)
        const node = document === undefined ? undefined : flattenStoredNodes(document.nodes).find(candidate => candidate.id === nodeId)

        if (node === undefined) {
            return
        }
        settleEdit(unsavedQuestion(), () => {
            showStoryboardChapter(documentId)
            view.value = 'grid'
            void nextTick(() => {
                board.reveal(nodeId)
                openEdit({ type: 'replace', nodeId }, withAddition(textOf([node])))
            })
        })
    }

    /** A new `[else if: ]` before the block's own `[else]`, or before its `[end]` when it has none. */
    function addBranchFromGraph(documentId: string, conditionId: string) {
        editFromGraph(documentId, conditionId, withNewBranch)
    }

    function addOptionFromGraph(documentId: string, choiceId: string) {
        editFromGraph(documentId, choiceId, choiceText => `${choiceText}\n> `)
    }

    return {
        editing,
        isEditChanged,
        editingHeading,
        editingId,
        pending,
        vocabulary,
        editProblems,
        editPageCount,
        canSaveEdit,
        settleEdit,
        unsavedQuestion,
        askBeforeLeaving,
        startEditing,
        startEditingBlock,
        startAdding,
        startAddingBlock,
        saveEdit,
        cancelEdit,
        answerSave,
        answerDiscard,
        answerKeepEditing,
        pickChapter,
        showView,
        revertText,
        goUpToStory,
        openFromStory,
        openFromGraph,
        addBranchFromGraph,
        addOptionFromGraph,
    }
}
