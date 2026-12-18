/**
 * Where the author is in the open project: the tab shown, the chapter the storyboard shows, the
 * name the Index opens on, and the requests sent to the storyboard from elsewhere. Leaving a tab
 * waits for the tab's leave guard, which may ask the author first.
 */

import { injectProvided } from '@cyberdeck/stage'
import type { NameKind } from '@cyberdeck/core'
import { provide, readonly, ref, type InjectionKey, type Ref } from 'vue'
import { INSIDE_PROJECT } from './provided'
import type { ShortcutId } from '../../shortcuts/shortcuts'

export const EDITOR_TABS = ['storyboard', 'import', 'cast', 'definitions', 'index', 'details', 'export'] as const
export type EditorTab = typeof EDITOR_TABS[number]

export type StoryboardRequestKind = 'goToBoard' | 'togglePanel' | 'reveal'

/** What the storyboard is asked to do, numbered so that the same request twice is seen twice. */
export interface StoryboardRequest {
    kind: StoryboardRequestKind
    nodeId?: string
    count: number
}

/**
 * True lets the tab shown be left at once. False means the tab asked the author first, and calls
 * `proceed` once they have chosen.
 */
export type LeaveGuard = (proceed: () => void) => boolean

export interface EditorNavigation {
    tab: Readonly<Ref<EditorTab>>
    /** Shows a tab, once the tab shown has nothing to lose. */
    switchTab: (id: EditorTab) => void
    /** Shows a tab now, clearing the message of the one left. */
    showTab: (id: EditorTab) => void
    /** Shows the storyboard's chapters after an import, keeping the message that says what was imported. */
    showImportedStory: () => void
    /** Runs what would leave the tab shown once nothing would be lost: the tab may ask the author first. */
    whenFree: (proceed: () => void) => void
    /** Asked before the tab shown changes or the project closes. */
    setLeaveGuard: (guard: LeaveGuard | null) => void
    /** The chapter or scene the storyboard shows. Null shows the first chapter. */
    storyboardChapterId: Readonly<Ref<string | null>>
    /** Shows a chapter or scene in the storyboard, leaving the tab shown as it is. */
    showStoryboardChapter: (chapterId: string) => void
    /** What the storyboard is asked to do from anywhere in the project. */
    storyboardRequest: Readonly<Ref<StoryboardRequest | null>>
    /** Storyboard requests already answered: each storyboard shown answers the one waiting, never one answered before. */
    answeredStoryboardRequests: WeakSet<object>
    /**
     * Shows a chapter or scene in the storyboard. With a node, shows the card itself, inside the blocks
     * holding it.
     */
    openStoryboard: (chapterId: string, nodeId?: string) => void
    /** The name the Index opens on, set by `openIndex`: the Index takes it once shown, which clears it. */
    takeIndexFocus: () => { kind: NameKind; id: string } | null
    openIndex: (kind: NameKind, id: string) => void
    /** Follows a shortcut of the whole project. True when the key was one, so that it goes no further. */
    followShortcut: (action: ShortcutId | null) => boolean
}

export interface EditorNavigationDependencies {
    initialTab: EditorTab
    /** Clears the message of the tab left. */
    clearMessages: () => void
}

const TAB_SHORTCUTS: Partial<Record<ShortcutId, EditorTab>> = {
    tabStoryboard: 'storyboard',
    tabImport: 'import',
    tabCast: 'cast',
    tabDefinitions: 'definitions',
    tabIndex: 'index',
    tabDetails: 'details',
    tabExport: 'export',
}

export function createEditorNavigation(dependencies: EditorNavigationDependencies): EditorNavigation {
    const tab = ref<EditorTab>(dependencies.initialTab)
    const storyboardChapterId = ref<string | null>(null)
    const storyboardRequest = ref<StoryboardRequest | null>(null)
    const indexFocus = ref<{ kind: NameKind; id: string } | null>(null)
    let leaveGuard: LeaveGuard | null = null

    function whenFree(proceed: () => void) {
        if (leaveGuard === null || leaveGuard(proceed)) {
            proceed()
        }
    }

    function showTab(id: EditorTab) {
        tab.value = id
        dependencies.clearMessages()
    }

    function switchTab(id: EditorTab) {
        if (id !== tab.value) {
            whenFree(() => showTab(id))
        }
    }

    function requestStoryboard(kind: StoryboardRequestKind, nodeId?: string) {
        storyboardRequest.value = { kind, ...(nodeId === undefined ? {} : { nodeId }), count: (storyboardRequest.value?.count ?? 0) + 1 }
    }

    function openStoryboard(chapterId: string, nodeId?: string) {
        whenFree(() => {
            storyboardChapterId.value = chapterId
            showTab('storyboard')

            if (nodeId !== undefined) {
                requestStoryboard('reveal', nodeId)
            }
        })
    }

    function openIndex(kind: NameKind, id: string) {
        whenFree(() => {
            indexFocus.value = { kind, id }
            showTab('index')
        })
    }

    function goToBoard() {
        // From another tab, asked only once the storyboard is shown: an author keeping on editing there asked nothing of it.
        if (tab.value === 'storyboard') {
            requestStoryboard('goToBoard')
        } else {
            whenFree(() => {
                showTab('storyboard')
                requestStoryboard('goToBoard')
            })
        }
    }

    function followShortcut(action: ShortcutId | null): boolean {
        const index = EDITOR_TABS.indexOf(tab.value)
        const target = action === 'previousTab' ? EDITOR_TABS[(index - 1 + EDITOR_TABS.length) % EDITOR_TABS.length]
            : action === 'nextTab' ? EDITOR_TABS[(index + 1) % EDITOR_TABS.length]
                : action === null ? undefined : TAB_SHORTCUTS[action]

        if (target !== undefined) {
            switchTab(target)
            return true
        }

        if (action === 'togglePanel' && tab.value === 'storyboard') {
            requestStoryboard(action)
            return true
        }

        if (action === 'goToBoard') {
            goToBoard()
            return true
        }
        return false
    }

    return {
        tab,
        switchTab,
        showTab,
        showImportedStory: () => {
            storyboardChapterId.value = null
            tab.value = 'storyboard'
        },
        whenFree,
        setLeaveGuard: guard => {
            leaveGuard = guard
        },
        storyboardChapterId: readonly(storyboardChapterId),
        showStoryboardChapter: chapterId => {
            storyboardChapterId.value = chapterId
        },
        storyboardRequest,
        answeredStoryboardRequests: new WeakSet<object>(),
        openStoryboard,
        takeIndexFocus: () => {
            const focus = indexFocus.value

            indexFocus.value = null
            return focus
        },
        openIndex,
        followShortcut,
    }
}

const EDITOR_NAVIGATION: InjectionKey<EditorNavigation> = Symbol('editor navigation')

export function provideEditorNavigation(navigation: EditorNavigation): void {
    provide(EDITOR_NAVIGATION, navigation)
}

export function useEditorNavigation(): EditorNavigation {
    return injectProvided(EDITOR_NAVIGATION, 'editor navigation', INSIDE_PROJECT)
}
