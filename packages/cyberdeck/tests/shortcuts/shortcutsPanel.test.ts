import { inScope, memoryStorage, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { createShortcutStore } from '../../src/shortcuts/shortcutStore'
import type { KeyPress } from '../../src/shortcuts/shortcuts'
import { useShortcutsPanel } from '../../src/shortcuts/useShortcutsPanel'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

/** A key handed to the panel, recording whether it was kept from the page. */
interface Pressed {
    isPrevented: boolean
    isStopped: boolean
}

/** The panel, open, over a shortcut store held in memory, the keys being handed in by the test. */
function panelOver() {
    const storage = memoryStorage()
    const store = createShortcutStore(() => storage, () => 'en')
    let hear: ((event: KeyPress) => void) | null = null

    store.openPanel()
    const panel = inScope(() => useShortcutsPanel({
        store,
        listenToKeys: press => {
            hear = press
        },
        locale: () => 'en',
        messages: () => messagesIn('en').shortcut,
    }))

    function press(key: string, modifiers: { ctrl?: boolean; alt?: boolean; shift?: boolean } = {}): Pressed {
        const pressed = { isPrevented: false, isStopped: false }

        hear?.({
            key,
            ctrlKey: modifiers.ctrl === true,
            metaKey: false,
            altKey: modifiers.alt === true,
            shiftKey: modifiers.shift === true,
            preventDefault: () => {
                pressed.isPrevented = true
            },
            stopPropagation: () => {
                pressed.isStopped = true
            },
        })
        return pressed
    }

    return { store, panel, press }
}

describe('the shortcuts\' panel', () => {
    it('closes on Escape, and leaves other keys to the page', () => {
        const { store, press } = panelOver()

        expect(press('a')).toEqual({ isPrevented: false, isStopped: false })
        expect(store.isPanelOpen.value).toBe(true)
        expect(press('Escape')).toEqual({ isPrevented: true, isStopped: false })
        expect(store.isPanelOpen.value).toBe(false)
    })

    it('takes the next keys as the action\'s new shortcut, waiting past modifiers alone', () => {
        const { store, panel, press } = panelOver()

        panel.capture('addPage')
        expect(panel.capturing.value).toBe('addPage')
        expect(press('Shift', { shift: true })).toEqual({ isPrevented: false, isStopped: false })
        expect(panel.capturing.value).toBe('addPage')
        expect(press('K', { shift: true, alt: true })).toEqual({ isPrevented: true, isStopped: true })
        expect(panel.capturing.value).toBeNull()
        expect(store.shortcuts.value.addPage).toEqual([{ key: 'k', ctrl: false, alt: true, shift: true }])
        expect(store.isPanelOpen.value).toBe(true)
    })

    it('gives up on Escape while capturing, the panel staying open', () => {
        const { store, panel, press } = panelOver()

        panel.capture('addPage')
        expect(press('Escape')).toEqual({ isPrevented: true, isStopped: true })
        expect(panel.capturing.value).toBeNull()
        expect(store.shortcuts.value.addPage).toEqual([{ key: 'n', ctrl: false, alt: false, shift: false }])
        expect(store.isPanelOpen.value).toBe(true)
    })

    it('asks before taking keys from another action, and keeps them on refusal', () => {
        const { store, panel, press } = panelOver()

        panel.capture('addPage')
        press('b')
        expect(panel.pending.value).toEqual({ actionId: 'addPage', chord: { key: 'b', ctrl: false, alt: false, shift: false }, conflicts: ['addBlock'] })
        expect(store.shortcuts.value.addPage[0]?.key).toBe('n')
        expect(panel.pendingText.value).toEqual({
            question: 'B already does “Add a block after”.',
            useFor: 'Use it for “Add a page after, or a chapter on the story\'s level”',
        })

        press('Escape')
        expect(store.isPanelOpen.value).toBe(true)

        panel.keepAsItWas()
        expect(panel.pending.value).toBeNull()
        expect(store.shortcuts.value.addBlock[0]?.key).toBe('b')
    })

    it('moves the keys over once confirmed', () => {
        const { store, panel, press } = panelOver()

        panel.capture('addPage')
        press('b')
        panel.confirm()
        expect(panel.pending.value).toBeNull()
        expect(store.shortcuts.value.addPage).toEqual([{ key: 'b', ctrl: false, alt: false, shift: false }])
        expect(store.shortcuts.value.addBlock).toEqual([])
    })

    it('lists each screen\'s actions, named, with their keys as written, then the keys that cannot change', () => {
        const { store, panel } = panelOver()
        const storyboard = panel.groups.value[0]

        store.change('addPage', { key: 'p', ctrl: true, alt: false, shift: false })
        expect(panel.groups.value.map(group => group.screen)).toEqual(['Storyboard', 'Editing a page', 'Everywhere'])
        expect(storyboard?.actions[0]).toEqual({ id: 'focusPrevious', label: 'Previous card', keys: ['←'] })
        expect(storyboard?.fixed).toEqual(Object.values(messagesIn('en').shortcut.fixedKeys.storyboard))
        expect(panel.groups.value[0]?.actions.find(action => action.id === 'addPage')?.keys).toEqual(['Ctrl+P'])
        expect(panel.pendingText.value).toBeNull()
    })
})
