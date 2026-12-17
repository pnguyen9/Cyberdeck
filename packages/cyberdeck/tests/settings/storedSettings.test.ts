import { afterEach, describe, expect, it } from 'vitest'
import { isReadonly, nextTick, ref } from 'vue'
import type { LanguageChoice, LanguageChoiceStore } from '@cyberdeck/stage'
import { inScope, memoryStorage, stopScopes } from '@cyberdeck/stage/testing'
import { createEditorSettings } from '../../src/settings/editorSettings'
import { usePreviewSettings } from '../../src/settings/previewSettings'
import { createLanguageChoice } from '../../src/settings/languageChoice'
import { createShortcutStore } from '../../src/shortcuts/shortcutStore'
import { DEFAULT_SHORTCUTS } from '../../src/shortcuts/shortcuts'

afterEach(stopScopes)

/** A storage that refuses to be read or written, as a browser blocking it does. */
const blocked = (): Storage => {
    throw new Error('The storage is blocked')
}

describe('the editor\'s settings', () => {
    it('are read from the storage given, and kept there as they change', () => {
        const storage = memoryStorage()

        storage.setItem('cyberdeck:settings', JSON.stringify({ blockPageLimit: 8 }))
        const store = createEditorSettings(() => storage)

        expect(store.settings.value).toEqual({ blockPageLimit: 8, paragraphsAsWritten: false })
        store.change({ paragraphsAsWritten: true })
        expect(JSON.parse(storage.getItem('cyberdeck:settings') ?? '{}')).toEqual({ blockPageLimit: 8, paragraphsAsWritten: true })
    })

    it('keep their defaults, and last until the page is closed, without a storage', () => {
        const store = createEditorSettings(blocked)

        expect(store.settings.value.blockPageLimit).toBe(5)
        store.change({ blockPageLimit: 3 })
        expect(store.settings.value.blockPageLimit).toBe(3)
    })

    it('take a block page limit only as a whole number from 1, from the storage and from a change alike', () => {
        const storage = memoryStorage()

        storage.setItem('cyberdeck:settings', JSON.stringify({ blockPageLimit: 0, paragraphsAsWritten: 'yes' }))
        const store = createEditorSettings(() => storage)

        expect(store.settings.value).toEqual({ blockPageLimit: 5, paragraphsAsWritten: false })
        store.change({ blockPageLimit: 7 })

        // An emptied number field reads as NaN.
        for (const refused of [0, -2, 2.5, Number.NaN]) {
            store.change({ blockPageLimit: refused, paragraphsAsWritten: true })
        }
        expect(store.settings.value).toEqual({ blockPageLimit: 7, paragraphsAsWritten: true })
        expect(JSON.parse(storage.getItem('cyberdeck:settings') ?? '{}')).toEqual({ blockPageLimit: 7, paragraphsAsWritten: true })
    })
})

/** Language choices held in memory, as a stand-in for the browser's storage. */
function memoryLanguageChoices(): LanguageChoiceStore {
    const kept = new Map<string, LanguageChoice>()

    return {
        isKept: key => kept.has(key),
        read: key => kept.get(key) ?? 'system',
        write: (key, choice) => kept.set(key, choice),
    }
}

describe('the language chosen for Cyberdeck', () => {
    it("is the system's until one is chosen, then kept in the store given under Cyberdeck's key", async () => {
        const store = memoryLanguageChoices()
        const choice = inScope(() => createLanguageChoice(store))

        expect(choice.value).toBe('system')
        choice.value = 'fr'
        await nextTick()
        expect(store.read('cyberdeck:language')).toBe('fr')
        expect(inScope(() => createLanguageChoice(store)).value).toBe('fr')
    })
})

describe('the shortcuts', () => {
    it('are saved as they change, and each store reads them from its own storage', () => {
        const storage = memoryStorage()
        const store = createShortcutStore(() => storage, () => 'en')

        store.change('showShortcuts', { key: 'F1', ctrl: false, alt: false, shift: false })
        expect(createShortcutStore(() => storage, () => 'en').shortcuts.value).toEqual(store.shortcuts.value)
        expect(createShortcutStore(() => memoryStorage(), () => 'en').shortcuts.value).toEqual(DEFAULT_SHORTCUTS)
        store.resetAll()
        expect(createShortcutStore(() => storage, () => 'en').shortcuts.value).toEqual(DEFAULT_SHORTCUTS)
    })

    it('open and close their panel through the store, whose open state is read-only to others', () => {
        const store = createShortcutStore(() => memoryStorage(), () => 'en')

        expect(store.isPanelOpen.value).toBe(false)
        store.openPanel()
        expect(store.isPanelOpen.value).toBe(true)
        store.closePanel()
        expect(store.isPanelOpen.value).toBe(false)
        expect(isReadonly(store.isPanelOpen)).toBe(true)
    })

    it('name an action\'s first keys in the language shown', () => {
        const locale = ref<'en' | 'fr'>('en')
        const store = createShortcutStore(() => memoryStorage(), () => locale.value)

        store.change('togglePanel', { key: 'p', ctrl: false, alt: false, shift: true })
        expect(store.keysOf('togglePanel')).toBe('Shift+P')
        locale.value = 'fr'
        expect(store.keysOf('togglePanel')).toBe('Maj+P')
    })
})

describe('the preview\'s player settings', () => {
    it('are read from the storage given, and kept there as they change', () => {
        const storage = memoryStorage()

        storage.setItem('cyberdeck:preview-settings', JSON.stringify({ textSpeed: 0 }))
        const preview = usePreviewSettings({ storage: () => storage, keyboardLayout: () => null })

        expect(preview.settings.value.textSpeed).toBe(0)
        preview.changeSettings({ ...preview.settings.value, musicVolume: 0.2 })
        expect(preview.settings.value.musicVolume).toBe(0.2)
        expect(JSON.parse(storage.getItem('cyberdeck:preview-settings') ?? '{}')).toMatchObject({ textSpeed: 0, musicVolume: 0.2 })
    })

    it('keep their defaults, and last until the page is closed, without a storage', () => {
        const preview = usePreviewSettings({ storage: blocked, keyboardLayout: () => null })

        expect(preview.settings.value.textSpeed).toBe(45)
        preview.changeSettings({ ...preview.settings.value, textSpeed: 0 })
        expect(preview.settings.value.textSpeed).toBe(0)
    })
})
