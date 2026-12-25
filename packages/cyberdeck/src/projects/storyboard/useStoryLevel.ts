import { TAG_KEYWORDS, tagText } from '@cyberdeck/core'
import { computed, nextTick, ref, watch } from 'vue'
import { actionFor, type ShortcutId, type ShortcutMap } from '../../shortcuts/shortcuts'
import type { DocumentStarter } from '../session/documentStarter'
import type { EditorPreview } from '../session/editorPreview'
import { useStoryCards, type StoryCardsDependencies } from './useStoryCards'
import { useStoryLevelInspector, type StoryLevelInspectorDependencies } from './useStoryLevelInspector'
import type { BoardKey } from './useStoryboardTab'
import type { Messages } from '../../i18n/messages'

/** The story's level as drawn: its board and its cards, each by the id of its chapter or scene. */
export interface StoryLevelScreen {
    focusBoard: () => void
    /** Scrolls just enough to show the card. */
    revealCard: (documentId: string) => void
}

/** The elements the story's level is drawn in, once the view has drawn them. */
export interface StoryLevelElements {
    board: () => HTMLElement | null
    card: (documentId: string) => HTMLElement | undefined
}

/** Makes the story's level's screen over the view's elements. */
export type StoryLevelScreenFactory = (elements: StoryLevelElements) => StoryLevelScreen

export interface StoryLevelDependencies
    extends StoryCardsDependencies,
    StoryLevelInspectorDependencies,
    Pick<EditorPreview, 'preview'>,
    Pick<DocumentStarter, 'startEmptyDocument'> {
    messages: () => Messages['storyLevel']
    common: () => Pick<Messages['common'], 'untitledChapter' | 'pageCount' | 'dungeonLabel' | 'download' | 'undone' | 'undoneLast'>
    /** The keys of every action, as the author set them. */
    shortcuts: () => ShortcutMap
    /** Opens a chapter or scene in the storyboard. */
    openDocument: (documentId: string) => void
    /** Shows the panel over the cards, in a window too narrow to hold it beside them. */
    showPanel: () => void
    screen: StoryLevelScreen
}

/** The element id of a card, which the board names as its active descendant. */
export const storyCardId = (documentId: string) => `story-${documentId}`

/** The tag that plays a scene, as the help on scenes shows it. */
export const PLAY_TAG = tagText(TAG_KEYWORDS.play, '…')

/** The keys moving the focus between cards, by how many cards they step. */
const FOCUS_STEPS: Partial<Record<ShortcutId, number>> = { focusPrevious: -1, focusAbove: -1, focusNext: 1, focusBelow: 1 }

/**
 * The story as the storyboard's first level: its cards, the card focused and what the inspector
 * shows of it, and the board's keys, which move the focus, open, move and add chapters.
 */
export function useStoryLevel(dependencies: StoryLevelDependencies) {
    const { open, chapters, scenes, documents, act, preview, startEmptyDocument, common, shortcuts, openDocument, showPanel, screen } = dependencies
    const cards = useStoryCards(dependencies)

    /** Every card in reading order: the chapters, then the scenes. */
    const stops = computed(() => documents.value.map(document => document.id))
    const focusedId = ref<string | null>(stops.value[0] ?? null)
    const focused = computed(() => documents.value.find(document => document.id === focusedId.value) ?? null)
    const isScene = computed(() => focused.value !== null && scenes.value.some(scene => scene.id === focused.value?.id))
    /** What the name being typed for the card in focus is: a scene's name or a chapter's title. */
    const renameLabel = computed(() => isScene.value ? dependencies.messages().sceneName : dependencies.messages().chapterTitle)
    const focusedIndex = computed(() => chapters.value.findIndex(chapter => chapter.id === focusedId.value))
    const activeDescendant = computed(() => focusedId.value === null ? undefined : storyCardId(focusedId.value))
    const cutId = ref<string | null>(null)

    watch(stops, ids => {
        if (focusedId.value === null || !ids.includes(focusedId.value)) {
            focusedId.value = ids[0] ?? null
        }
    })

    const inspector = useStoryLevelInspector(dependencies, cards, { focusedId, focused, isScene, focusBoard: screen.focusBoard })

    async function moveTo(chapterId: string, toIndex: number) {
        if (toIndex >= 0 && toIndex < chapters.value.length) {
            await act(() => open.moveChapter(chapterId, toIndex))
        }
    }

    /** A new chapter right after the one focused, or at the end. */
    function addChapterAfterFocus() {
        void startEmptyDocument('chapter', focusedIndex.value === -1 ? undefined : focusedIndex.value + 1)
    }

    function addScene() {
        void startEmptyDocument('scene')
    }

    /** Focuses a card clicked and shows its panel, the board keeping the keyboard. */
    function pick(documentId: string) {
        focusedId.value = documentId
        showPanel()
        screen.focusBoard()
    }

    function previewFocused() {
        if (focusedId.value !== null) {
            void preview(focusedId.value)
        }
    }

    function openFocused() {
        if (focusedId.value !== null) {
            openDocument(focusedId.value)
        }
    }

    /** Moves the focus by the action's step or to an end. False for an action that does not move it. */
    function stepFocus(action: ShortcutId): boolean {
        const step = FOCUS_STEPS[action]

        if (step === undefined && action !== 'focusFirst' && action !== 'focusLast') {
            return false
        }
        const index = stops.value.indexOf(focusedId.value ?? '')
        const lastIndex = stops.value.length - 1
        const target = action === 'focusFirst' ? 0 : action === 'focusLast' ? lastIndex : Math.min(lastIndex, Math.max(0, index + (step ?? 0)))

        focusedId.value = stops.value[target] ?? focusedId.value
        const shownId = focusedId.value

        if (shownId !== null) {
            void nextTick(() => screen.revealCard(shownId))
        }
        return true
    }

    /** Moves the focused chapter one place back or forward, or the chapter cut to after the focused one. */
    function runMove(action: ShortcutId, chapterId: string | null) {
        if (action === 'paste') {
            const cut = cutId.value
            const from = chapters.value.findIndex(chapter => chapter.id === cut)

            if (cut !== null && from !== -1 && focusedIndex.value !== -1) {
                cutId.value = null
                void moveTo(cut, from < focusedIndex.value ? focusedIndex.value : focusedIndex.value + 1)
            }
            return
        }

        if (chapterId !== null) {
            void moveTo(chapterId, focusedIndex.value + (action === 'moveSelectionBack' || action === 'moveSelectionUp' ? -1 : 1))
        }
    }

    function undo() {
        if (open.canUndo) {
            let canUndoMore = false

            void act(async () => {
                await open.undo()
                canUndoMore = open.canUndo
            }, () => canUndoMore ? common().undone : common().undoneLast)
        }
    }

    /** Runs an action of the board's keys. Says whether the key was used, its default then cancelled. */
    function runAction(action: ShortcutId): boolean {
        if (stepFocus(action)) {
            return true
        }
        const chapterId = focusedIndex.value === -1 ? null : focusedId.value

        switch (action) {
            case 'edit':
                openFocused()
                return true
            case 'moveSelectionBack':
            case 'moveSelectionUp':
            case 'moveSelectionForward':
            case 'moveSelectionDown':
            case 'paste':
                runMove(action, chapterId)
                return true
            case 'cut':
                cutId.value = chapterId
                return true
            case 'remove':
                inspector.askRemove()
                // The question is in the panel.
                showPanel()
                return true
            case 'addPage':
                addChapterAfterFocus()
                return true
            case 'undo':
                undo()
                return true
            case 'previewFromHere':
                if (chapterId !== null) {
                    void preview(chapterId)
                }
                return true
            case 'leave':
                cutId.value = null
                inspector.dropRemove()
                return false
            default:
                return false
        }
    }

    /** Runs the board's action of the keys pressed. False, leaving the key to the page, when they name none or the action leaves it. */
    function pressKey(key: BoardKey): boolean {
        const action = actionFor(shortcuts(), key, 'Storyboard')

        return action !== null && runAction(action)
    }

    return {
        ...inspector,
        routes: cards.routes,
        sceneCards: cards.sceneCards,
        focusedId,
        focused,
        isScene,
        renameLabel,
        activeDescendant,
        cutId,
        addChapterAfterFocus,
        addScene,
        pick,
        previewFocused,
        openFocused,
        runAction,
        pressKey,
    }
}
