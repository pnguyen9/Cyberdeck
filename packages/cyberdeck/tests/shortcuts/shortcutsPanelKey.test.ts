import { inScope, memoryStorage, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import type { KeyPress } from '../../src/shortcuts/shortcuts'
import { createShortcutStore } from '../../src/shortcuts/shortcutStore'
import { useShortcutsPanelKey, type ShortcutPress } from '../../src/shortcuts/useShortcutsPanelKey'

afterEach(stopScopes)

/** A key pressed without modifiers. */
function pressOf(key: string): KeyPress {
    return { key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, preventDefault: () => undefined, stopPropagation: () => undefined }
}

/** The panel's key over a page whose presses the test hands in, with or without the preview shown. */
function panelKeyOver() {
    const storage = memoryStorage()
    const store = createShortcutStore(() => storage, () => 'en')
    const isPreviewing = ref(false)
    let take: ((press: ShortcutPress) => boolean) | null = null
    let isListening = false

    inScope(() => {
        useShortcutsPanelKey({
            keys: {
                listen: taking => {
                    take = taking
                    isListening = true
                    return () => {
                        isListening = false
                    }
                },
            },
            store,
            hasOwnKeys: () => isPreviewing.value,
        })
        return true
    })
    const press = (key: string, isTyping = false) => take?.({ keys: pressOf(key), isTyping }) ?? false

    return { store, isPreviewing, press, isListening: () => isListening }
}

describe('the key opening the shortcuts\' panel', () => {
    it('opens the panel, taking the key, and only that key', () => {
        const { store, press } = panelKeyOver()

        expect(press('a')).toBe(false)
        expect(store.isPanelOpen.value).toBe(false)
        expect(press('?')).toBe(true)
        expect(store.isPanelOpen.value).toBe(true)
        expect(press('?')).toBe(false)
    })

    it('leaves the key to a field being typed in, and to the preview', () => {
        const { store, isPreviewing, press } = panelKeyOver()

        expect(press('?', true)).toBe(false)
        isPreviewing.value = true
        expect(press('?')).toBe(false)
        expect(store.isPanelOpen.value).toBe(false)
    })

    it('stops listening with its scope', () => {
        const { isListening } = panelKeyOver()

        expect(isListening()).toBe(true)
        stopScopes()
        expect(isListening()).toBe(false)
    })
})
