import {
    blockOfContainer,
    flattenStoredNodes,
    languageNameOrCode,
    locateNode,
    playPlacesOf,
    storyboardEntries,
    storyboardLevel,
    storyFlow,
    type DropSlot,
    type LevelElement,
    type StoryWords,
} from '@cyberdeck/core'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import type { EditorNavigation } from '../session/editorNavigation'
import type { ProjectModel } from '../session/projectModel'
import { emptyLaneId, NO_SELECTION, type GridSelection, type PlacedElement } from '../session/gridSelection'
import type { StoryboardScreen } from './storyboardScreen'
import { documentTitle } from './documentTitle'
import type { AddPlace, BlockElement, EditableEntry, StoryboardView } from './storyboardTypes'
import type { Messages } from '../../i18n/messages'


/** A stop of the keyboard in the grid: an element, or the stand-in of an empty branch. */
export interface GridItem extends PlacedElement {
    index: number
    element: LevelElement | null
}

export interface StoryboardBoardDependencies
    extends Pick<ProjectModel, 'project' | 'chapters' | 'scenes' | 'documents' | 'language'>,
    Pick<EditorNavigation, 'storyboardChapterId' | 'storyboardRequest'> {
    words: () => StoryWords
    blockPageLimit: () => number
    /** The editor's language, which languages are named in. */
    locale: () => string
    messages: () => Pick<Messages['common'], 'sceneLabel' | 'untitledChapter' | 'dungeonLabel'> & Pick<Messages['storyboard'], 'hollowChapter'>
    screen: Pick<StoryboardScreen, 'scrollToElement'>
}

export type StoryboardBoard = ReturnType<typeof useStoryboardBoard>

/**
 * What the storyboard shows and where the author is on it: the chapter or scene, the view, the level
 * of the grid, the focus, the selection and the hint, with the moves that every command shares.
 */
export function useStoryboardBoard(dependencies: StoryboardBoardDependencies) {
    const { project, chapters, scenes, documents, language, storyboardChapterId, storyboardRequest, words, locale, messages, screen } = dependencies

    /** Chapters then scenes: the storyboard shows either. */
    const chapter = computed(() =>
        documents.value.find(candidate => candidate.id === storyboardChapterId.value) ?? chapters.value[0] ?? scenes.value[0] ?? null)
    const isScene = computed(() => chapter.value !== null && project.value.sceneOrder.includes(chapter.value.id))
    /** For a scene, every `[play]` and walk playing it, in whichever chapter or scene: a way back to each. */
    const playedFrom = computed(() => {
        const scene = chapter.value

        if (scene === null || !isScene.value) {
            return []
        }
        return playPlacesOf(project.value, documents.value, scene.id).map(({ chapter: document, nodeId, dungeon }) => {
            const title = documentTitle(document, project.value.sceneOrder.includes(document.id), messages())

            return {
                documentId: document.id,
                nodeId,
                title: dungeon === null ? title : `${title} · ${messages().dungeonLabel({ name: dungeon.name })}`,
            }
        })
    })
    const sceneNames = computed(() => new Map(scenes.value.map(scene => [scene.id, scene.title ?? ''])))
    /**
     * The grid sorts cards like slides. The tree shows each condition's branches side by side, for
     * reading, not moving.
     */
    const view = ref<StoryboardView>('grid')
    /** In a narrow window, the panel slides over the board from the right. In a wide one, it is always beside it. */
    const isPanelShown = ref(false)

    /** The story's level, above the chapters: shown first, until a chapter is opened. */
    const isStoryLevel = ref(storyboardChapterId.value === null)

    watch(storyboardChapterId, chapterId => {
        if (chapterId !== null) {
            isStoryLevel.value = false
        }
    })
    watch(storyboardRequest, request => {
        if (request?.kind === 'reveal') {
            isStoryLevel.value = false
        }
    })

    /** The block whose branches the grid shows. Null for the chapter's own level. */
    const blockId = ref<string | null>(null)
    /** Over the whole story: an ending in one chapter can leave the next one unread, a scene that ends what follows its plays. */
    const flow = computed(() => storyFlow(chapters.value, scenes.value))
    /** Nodes no path reaches. */
    const unreachableIds = computed(() => flow.value.unreachableIds)
    const chapterUnreachableCount = computed(() => chapter.value === null
        ? 0
        : flattenStoredNodes(chapter.value.nodes)
            .filter(node => (node.type === 'page' || node.type === 'choice') && unreachableIds.value.has(node.id)).length)
    const level = computed(() => chapter.value === null
        ? null
        : storyboardLevel(chapter.value, project.value, blockId.value, {
            words: words(),
            blockPageLimit: dependencies.blockPageLimit(),
            sceneNames: sceneNames.value,
            playStops: flow.value.playStops,
            unreachableIds: unreachableIds.value,
            endlessLoopIds: flow.value.endlessLoopIds,
        }))
    const gridItems = computed<GridItem[]>(() => (level.value?.lanes ?? []).flatMap((lane): GridItem[] => lane.elements.length === 0
        ? [{ id: emptyLaneId(lane.containerId), containerId: lane.containerId, index: 0, element: null }]
        : lane.elements.map(element => ({ id: element.id, containerId: lane.containerId, index: element.index, element }))))
    const itemsById = computed(() => new Map(gridItems.value.map(item => [item.id, item])))
    const treeEntries = computed(() =>
        chapter.value === null ? [] : storyboardEntries(chapter.value, project.value, { sceneNames: sceneNames.value, words: words() }))
    const entriesById = computed(() => new Map(treeEntries.value.map(entry => [entry.id, entry])))
    /** The elements of a list of the level shown, in order. */
    const siblingsOf = (containerId: string | null) =>
        gridItems.value.filter(item => item.containerId === containerId && item.element !== null)

    /** Where the keyboard is: hovering an element does not select it. */
    const focusedId = ref<string | null>(null)
    const selection = ref<GridSelection>(NO_SELECTION)
    const anchorId = ref<string | null>(null)
    /** The hint the last command left, worded each time it is shown, so that it follows the editor's language. */
    const hintWording = shallowRef<(() => string) | null>(null)

    /** The selection as far as it is on screen: nodes removed, or out of the level shown, drop out of it. */
    const shownSelection = computed<GridSelection>(() => {
        const ids = selection.value.ids.filter(id => {
            const item = itemsById.value.get(id)

            return item !== undefined && item.element !== null && item.containerId === selection.value.containerId
        })

        return ids.length === 0 ? NO_SELECTION : { containerId: selection.value.containerId, ids }
    })
    const selectedIds = computed(() => new Set(shownSelection.value.ids))
    const focusedItem = computed(() => view.value === 'grid' ? itemsById.value.get(focusedId.value ?? '') ?? null : null)
    const focusedEntry = computed((): EditableEntry | null => {
        if (view.value === 'tree') {
            const entry = entriesById.value.get(focusedId.value ?? '')

            return entry?.type === 'card' || entry?.type === 'marker' ? entry : null
        }
        const element = focusedItem.value?.element

        return element?.kind === 'entry' ? element.entry : null
    })
    const focusedBlock = computed((): BlockElement | null => focusedItem.value?.element?.kind === 'block' ? focusedItem.value.element : null)
    /** The focused element as the board's markup names it, for screen readers: the grid's elements and the tree's entries apart. */
    const activeDescendantId = computed(() =>
        focusedId.value === null ? undefined : `${view.value === 'grid' ? 'element' : 'entry'}-${focusedId.value}`)
    const isFocusUnreached = computed(() => focusedId.value !== null && unreachableIds.value.has(focusedId.value))
    /** The focus is on an empty slot of the grid: a branch with nothing in it yet. */
    const isEmptySlot = computed(() => focusedItem.value?.element === null)
    /** Where a page added from the panel goes: the chapter's first, into the empty branch focused, or after the focus. */
    const addPlace = computed((): AddPlace => {
        if (chapter.value?.nodes.length === 0) {
            return 'firstPage'
        }
        return isEmptySlot.value ? 'emptySlot' : 'afterFocus'
    })
    const chapterTitle = computed(() => chapter.value === null ? '' : documentTitle(chapter.value, isScene.value, messages()))
    /** What a chapter with no text yet in the language shown says it becomes: null for one written in it. */
    const hollowNote = computed(() =>
        chapter.value?.hollow === true ? messages().hollowChapter({ language: languageNameOrCode(language.value, locale()) }) : null)

    watch(() => chapter.value?.id, () => {
        blockId.value = null
        focusedId.value = null
        selection.value = NO_SELECTION
        anchorId.value = null
        hintWording.value = null
    }, { immediate: true })

    /** A block undone or removed while shown: back to the chapter. */
    watch(level, current => {
        if (current === null && blockId.value !== null) {
            blockId.value = null
        }
    })

    function scrollToFocus() {
        void nextTick(() => screen.scrollToElement(focusedId.value ?? ''))
    }

    /** Shows a card wherever it is, inside the blocks holding it, and puts the focus on it without changing the selection. */
    function reveal(nodeId: string) {
        const current = chapter.value
        const place = current === null ? null : locateNode(current, nodeId)

        if (current === null || place === null) {
            return
        }

        if (view.value === 'grid') {
            blockId.value = blockOfContainer(current, place.containerId)
        }
        focusedId.value = nodeId
        scrollToFocus()
    }

    /** Shows the level holding the nodes and selects them, after they moved or were written. */
    function follow(nodeIds: readonly string[]) {
        const current = chapter.value
        const firstId = nodeIds[0]
        const place = current === null || firstId === undefined ? null : locateNode(current, firstId)

        if (current === null || firstId === undefined || place === null) {
            return
        }

        if (view.value === 'grid') {
            blockId.value = blockOfContainer(current, place.containerId)
        }
        selection.value = {
            containerId: place.containerId,
            ids: nodeIds.filter(nodeId => locateNode(current, nodeId)?.containerId === place.containerId),
        }
        focusedId.value = firstId
        anchorId.value = firstId
        scrollToFocus()
    }

    /**
     * Right after the focused element. In an empty branch, at its start. With no focus, at the end of
     * the level's first list.
     */
    function slotAfterFocus(): DropSlot {
        if (view.value === 'tree') {
            return entriesById.value.get(focusedId.value ?? '')?.slot ?? { containerId: null, index: chapter.value?.nodes.length ?? 0 }
        }
        const firstLane = level.value?.lanes[0]
        const item = focusedItem.value ?? gridItems.value.findLast(candidate => candidate.containerId === firstLane?.containerId) ?? null

        return item === null
            ? { containerId: null, index: 0 }
            : { containerId: item.containerId, index: item.element === null ? 0 : item.index + 1 }
    }

    return {
        chapter,
        isScene,
        playedFrom,
        view,
        isPanelShown,
        isStoryLevel,
        blockId,
        unreachableIds,
        chapterUnreachableCount,
        level,
        gridItems,
        itemsById,
        treeEntries,
        entriesById,
        siblingsOf,
        focusedId,
        selection,
        anchorId,
        hintWording,
        hint: computed(() => hintWording.value?.() ?? null),
        shownSelection,
        selectedIds,
        focusedItem,
        focusedEntry,
        focusedBlock,
        activeDescendantId,
        isFocusUnreached,
        isEmptySlot,
        addPlace,
        chapterTitle,
        hollowNote,
        scrollToFocus,
        reveal,
        follow,
        slotAfterFocus,
    }
}
