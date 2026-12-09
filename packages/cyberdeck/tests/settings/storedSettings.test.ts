import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { inScope, stopScopes } from '../../../stage/tests/effectScopes'
import { memoryStorage } from '../../../stage/tests/memoryStorage'
import { createEditorSettings } from '../../src/settings/editorSettings'
import { createLanguageChoice } from '../../src/settings/languageChoice'
import { createShortcutStore } from '../../src/shortcuts/shortcutStore'
import { DEFAULT_SHORTCUTS } from '../../src/shortcuts/shortcuts'

afterEach(stopScopes)

/** A storage that refuses to be read or written, as a browser blocking it does. */
const blocked = (): Storage => {
  throw new Error('The storage is blocked')
}

describe('the editor\'s settings', () => {
  it('are read from the storage given, and kept there as they change', async () => {
    const storage = memoryStorage()
    storage.setItem('cyberdeck:settings', JSON.stringify({ blockPageLimit: 8 }))
    const settings = inScope(() => createEditorSettings(() => storage))
    expect(settings.value).toEqual({ blockPageLimit: 8, paragraphsAsWritten: false })
    settings.value.paragraphsAsWritten = true
    await nextTick()
    expect(JSON.parse(storage.getItem('cyberdeck:settings') ?? '{}')).toEqual({ blockPageLimit: 8, paragraphsAsWritten: true })
  })

  it('keep their defaults, and last until the page is closed, without a storage', async () => {
    const settings = inScope(() => createEditorSettings(blocked))
    expect(settings.value.blockPageLimit).toBe(5)
    settings.value.blockPageLimit = 3
    await nextTick()
    expect(settings.value.blockPageLimit).toBe(3)
  })
})

describe('the language chosen for Cyberdeck', () => {
  it('is kept in the storage given', async () => {
    const storage = memoryStorage()
    const choice = inScope(() => createLanguageChoice(() => storage))
    choice.value = 'fr'
    await nextTick()
    expect(inScope(() => createLanguageChoice(() => storage)).value).toBe('fr')
  })
})

describe('the shortcuts', () => {
  it('are saved as they change, and each store reads them from its own storage', () => {
    const storage = memoryStorage()
    const store = createShortcutStore(() => storage)
    store.change('showShortcuts', { key: 'F1', ctrl: false, alt: false, shift: false })
    expect(createShortcutStore(() => storage).shortcuts.value).toEqual(store.shortcuts.value)
    expect(createShortcutStore(() => memoryStorage()).shortcuts.value).toEqual(DEFAULT_SHORTCUTS)
    store.resetAll()
    expect(createShortcutStore(() => storage).shortcuts.value).toEqual(DEFAULT_SHORTCUTS)
  })
})
