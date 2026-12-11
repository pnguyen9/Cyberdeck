import { flattenStoredNodes, type NodeEditTarget, type StoredNode } from '@cyberdeck/core'
import { watch, type Ref } from 'vue'
import type { StoryboardBoard } from './useStoryboardBoard'

/** The edit open, as far as the Text view reads and writes it. */
export interface TextViewEdit {
    text: string
    original: string
}

export interface StoryboardTextViewDependencies {
    board: Pick<StoryboardBoard, 'chapter' | 'view' | 'blockId'>
    editing: Ref<TextViewEdit | null>
    /** Opens the nodes given, or the whole chapter, as text to edit. */
    openEdit: (target: NodeEditTarget, text: string) => void
    textOf: (nodes: readonly StoredNode[]) => string
}

/**
 * The Text view: the level being worked on, as the text it imports from, written like a document.
 * It is the block opened in the grid, or the whole chapter. Saving writes that part anew, as editing
 * a page does, and the text is always open: after saving, after another chapter is picked.
 */
export function useStoryboardTextView(dependencies: StoryboardTextViewDependencies) {
    const { board, editing, openEdit, textOf } = dependencies
    const { chapter, view, blockId } = board

    function openTextEdit() {
        const current = chapter.value

        if (current === null) {
            return
        }
        const block = blockId.value === null ? undefined : flattenStoredNodes(current.nodes).find(node => node.id === blockId.value)

        if (block !== undefined) {
            openEdit({ type: 'replace', nodeId: block.id }, textOf([block]))
        } else {
            openEdit({ type: 'whole' }, textOf(current.nodes))
        }
    }

    watch([view, () => chapter.value?.id, () => editing.value === null, blockId], ([shown, , isClosed]) => {
        if (shown === 'text' && isClosed) {
            openTextEdit()
        }
    })

    /** Undoes the changes not saved yet. The text stays open. */
    function revertText() {
        if (editing.value !== null) {
            editing.value = { ...editing.value, text: editing.value.original }
        }
    }

    return { revertText }
}
