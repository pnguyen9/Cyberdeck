import { describe, expect, it } from 'vitest'
import { createEditorNavigation, type EditorTab, type LeaveGuard } from '../../../src/projects/session/editorNavigation'

/** Navigation starting on `initialTab`, counting the messages it cleared. */
function navigationOn(initialTab: EditorTab = 'storyboard') {
    const cleared = { count: 0 }
    const navigation = createEditorNavigation({ initialTab, clearMessages: () => cleared.count++ })

    return { navigation, cleared }
}

/** A leave guard that asks the author: it holds what would leave until `answer` is called. */
function askingGuard() {
    const waiting: (() => void)[] = []
    const guard: LeaveGuard = proceed => {
        waiting.push(proceed)
        return false
    }

    return { guard, waiting, answer: () => waiting.splice(0).forEach(proceed => proceed()) }
}

describe('editor navigation', () => {
    it('switches tabs, clearing the message of the tab left, and does nothing for the tab shown', () => {
        const { navigation, cleared } = navigationOn()

        navigation.switchTab('storyboard')
        expect(cleared.count).toBe(0)
        navigation.switchTab('cast')
        expect(navigation.tab.value).toBe('cast')
        expect(cleared.count).toBe(1)
    })

    it('waits for the leave guard before leaving, and leaves at once once it is taken away', () => {
        const { navigation } = navigationOn()
        const asking = askingGuard()

        navigation.setLeaveGuard(asking.guard)
        navigation.switchTab('export')
        expect(navigation.tab.value).toBe('storyboard')
        asking.answer()
        expect(navigation.tab.value).toBe('export')
        navigation.setLeaveGuard(null)
        navigation.switchTab('index')
        expect(navigation.tab.value).toBe('index')
    })

    it('opens a chapter in the storyboard, and asks it to reveal a node, numbering each request', () => {
        const { navigation } = navigationOn('cast')

        navigation.openStoryboard('chapter-1')
        expect(navigation.tab.value).toBe('storyboard')
        expect(navigation.storyboardChapterId.value).toBe('chapter-1')
        expect(navigation.storyboardRequest.value).toBeNull()
        navigation.openStoryboard('chapter-2', 'node-7')
        expect(navigation.storyboardRequest.value).toEqual({ kind: 'reveal', nodeId: 'node-7', count: 1 })
        navigation.openStoryboard('chapter-2', 'node-7')
        expect(navigation.storyboardRequest.value).toEqual({ kind: 'reveal', nodeId: 'node-7', count: 2 })
    })

    it('opens the Index on a name once the tab shown is free', () => {
        const { navigation } = navigationOn()
        const asking = askingGuard()

        navigation.setLeaveGuard(asking.guard)
        navigation.openIndex('counter', 'coins')
        expect(navigation.tab.value).not.toBe('index')
        asking.answer()
        expect(navigation.tab.value).toBe('index')
        expect(navigation.takeIndexFocus()).toEqual({ kind: 'counter', id: 'coins' })
        expect(navigation.takeIndexFocus()).toBeNull()
    })

    it('shows the imported story from its first chapter, keeping the message of the import', () => {
        const { navigation, cleared } = navigationOn('import')

        navigation.showStoryboardChapter('chapter-3')
        expect(navigation.tab.value).toBe('import')
        navigation.showImportedStory()
        expect(navigation.tab.value).toBe('storyboard')
        expect(navigation.storyboardChapterId.value).toBeNull()
        expect(cleared.count).toBe(0)
    })

    it('follows the tab shortcuts, going round at either end', () => {
        const { navigation } = navigationOn()

        expect(navigation.followShortcut('previousTab')).toBe(true)
        expect(navigation.tab.value).toBe('export')
        expect(navigation.followShortcut('nextTab')).toBe(true)
        expect(navigation.tab.value).toBe('storyboard')
        expect(navigation.followShortcut('tabDefinitions')).toBe(true)
        expect(navigation.tab.value).toBe('definitions')
    })

    it('passes the panel toggle to the storyboard only while it is shown, and lets other keys go', () => {
        const { navigation } = navigationOn('cast')

        expect(navigation.followShortcut('togglePanel')).toBe(false)
        expect(navigation.storyboardRequest.value).toBeNull()
        expect(navigation.followShortcut(null)).toBe(false)
        expect(navigation.followShortcut('focusNext')).toBe(false)
        navigation.switchTab('storyboard')
        expect(navigation.followShortcut('togglePanel')).toBe(true)
        expect(navigation.storyboardRequest.value).toEqual({ kind: 'togglePanel', count: 1 })
    })

    it('goes to the board from another tab only once the tab shown is free', () => {
        const { navigation } = navigationOn('details')
        const asking = askingGuard()

        navigation.setLeaveGuard(asking.guard)
        expect(navigation.followShortcut('goToBoard')).toBe(true)
        expect(navigation.storyboardRequest.value).toBeNull()
        asking.answer()
        expect(navigation.tab.value).toBe('storyboard')
        expect(navigation.storyboardRequest.value).toEqual({ kind: 'goToBoard', count: 1 })
        expect(navigation.followShortcut('goToBoard')).toBe(true)
        expect(asking.waiting).toEqual([])
        expect(navigation.storyboardRequest.value).toEqual({ kind: 'goToBoard', count: 2 })
    })
})
