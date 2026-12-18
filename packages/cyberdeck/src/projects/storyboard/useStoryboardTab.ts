import type { ImportProblem, PageLayout, StoryWords } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { actionFor, type ShortcutId, type ShortcutMap } from '../../shortcuts/shortcuts'
import type { EditorNavigation } from '../session/editorNavigation'
import type { EditorPreview } from '../session/editorPreview'
import type { ProjectModel } from '../session/projectModel'
import type { StoryboardScreen } from './storyboardScreen'
import { useStoryboardBoard } from './useStoryboardBoard'
import { useStoryboardEditing } from './useStoryboardEditing'
import { useStoryboardLabels } from './useStoryboardLabels'
import { useStoryboardMoves } from './useStoryboardMoves'
import { useStoryboardSelection } from './useStoryboardSelection'
import type { Messages } from '../../i18n/messages'

export interface StoryboardTabDependencies
    extends Pick<ProjectModel, 'open' | 'act' | 'project' | 'chapters' | 'scenes' | 'documents' | 'language'>,
    Pick<EditorNavigation, 'storyboardChapterId' | 'storyboardRequest' | 'showStoryboardChapter' | 'answeredStoryboardRequests'>,
    Pick<EditorPreview, 'previewFrom'> {
    words: () => StoryWords
    blockPageLimit: () => number
    locale: () => Locale
    layout: PageLayout
    now: () => Date
    /** The keys of every action, as the author set them. */
    shortcuts: () => ShortcutMap
    /** The first keys of an action, as the hints show them. */
    keysOf: (actionId: ShortcutId) => string
    messages: () => Messages['storyboard']
    common: () => Messages['common']
    /** The kinds of names as the Index heads them. */
    indexKinds: () => Messages['index']['kindLabels']
    /** A problem of the text open in the panel or the Text view, in the editor's language. */
    describeProblem: (problem: ImportProblem) => string
    screen: StoryboardScreen
}

/** A key pressed on the board, with the modifiers held. */
export type BoardKey = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>

/**
 * The storyboard tab's presenters, each given the others it works with: the board, the editing, the
 * moves, the selection and the labels, with the keys pressed on the board turned into their actions.
 */
export function useStoryboardTab(dependencies: StoryboardTabDependencies) {
    const { shortcuts, messages, common } = dependencies
    const board = useStoryboardBoard({
        ...dependencies,
        messages: () => ({ ...common(), hollowChapter: messages().hollowChapter }),
    })
    const editing = useStoryboardEditing({ ...dependencies, board })
    const moves = useStoryboardMoves({
        ...dependencies,
        board,
        editing,
        messages: () => ({ ...messages(), undone: common().undone, undoneLast: common().undoneLast }),
    })
    const selection = useStoryboardSelection({ ...dependencies, board, editing, moves, answeredRequests: dependencies.answeredStoryboardRequests })
    const labels = useStoryboardLabels({ ...dependencies, board, editing })

    /** Runs the board's action of the keys pressed. False, leaving the key to the page, when they name none or the shortcuts. */
    function pressKey(key: BoardKey): boolean {
        return selection.handleAction(actionFor(shortcuts(), key, 'Storyboard'), key.shiftKey)
    }

    return { board, editing, moves, selection, labels, pressKey }
}
