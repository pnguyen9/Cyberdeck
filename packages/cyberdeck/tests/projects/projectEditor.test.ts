import { previewImport, readProjectBackup } from '@cyberdeck/core'
import { inScope, memoryStorage, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createNewProject, OpenProject } from '../../src/projects/session/openProject'
import { createProjectModel } from '../../src/projects/session/projectModel'
import { startingTab, useProjectEditor } from '../../src/projects/useProjectEditor'
import { createShortcutStore } from '../../src/shortcuts/shortcutStore'
import type { KeyPress, ShortcutId } from '../../src/shortcuts/shortcuts'
import { memoryLinks } from './memoryLinks'
import { memoryProjectStore } from '../../src/platform/memoryProjectStore'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const NOW = '2026-12-10T12:00:00.000Z'
const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

/**
 * The editor's header over a project of the text given, held in memory. What waits for unsaved work
 * is held until `release` lets it go. The shortcuts followed are recorded; the fake navigation
 * takes every action but the storyboard panel's.
 */
async function projectEditorOver(text: string) {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)

    await open.importText(previewImport(text, open.project, layout), { type: 'newChapters' }, null)
    const model = createProjectModel(open, error => String(error))
    const { links, files } = memoryLinks()
    const waiting: (() => void)[] = []
    const storage = memoryStorage()
    const shortcuts = createShortcutStore(() => storage, () => 'en')
    const followed: (ShortcutId | null)[] = []
    let hear: ((event: KeyPress) => void) | null = null
    const focused: string[] = []
    const editor = inScope(() => useProjectEditor({
        ...model,
        whenFree: proceed => waiting.push(proceed),
        followShortcut: action => {
            followed.push(action)
            return action !== null && action !== 'togglePanel'
        },
        now: () => new Date(NOW),
        downloadLinks: links,
        locale: () => 'en',
        messages: () => messagesIn('en').editor,
        shortcuts,
        listenToKeys: press => {
            hear = press
        },
        screen: {
            focusNameField: () => focused.push('name field'),
            focusRenameButton: () => focused.push('rename button'),
        },
    }))

    /** Presses a key with the modifiers given, telling whether its default was cancelled. */
    function press(key: string, modifiers: { alt?: boolean; ctrl?: boolean } = {}) {
        let isPrevented = false

        hear?.({
            key,
            ctrlKey: modifiers.ctrl === true,
            metaKey: false,
            altKey: modifiers.alt === true,
            shiftKey: false,
            preventDefault: () => {
                isPrevented = true
            },
            stopPropagation: () => undefined,
        })
        return isPrevented
    }

    function release() {
        waiting.splice(0).forEach(proceed => {
            proceed()
        })
    }

    return { editor, model, files, waiting, release, shortcuts, followed, press, focused }
}

describe('project editor', () => {
    it('adds a language once nothing unsaved is in the way, then takes it out while it has no text', async () => {
        const { editor, model, waiting, release } = await projectEditorOver('# One\nHello.')

        expect(editor.storyLanguages.value).toEqual([{ code: 'en', label: 'English', isShown: true }])
        expect([editor.canChangeLanguage.value, editor.isShownLanguageEmpty.value]).toEqual([true, false])

        editor.startPicking('add')
        editor.confirmLanguage()
        expect([editor.pickingLanguage.value, waiting.length]).toEqual(['add', 0])
        editor.languagePicked.value = 'fr'
        editor.confirmLanguage()
        expect([editor.pickingLanguage.value, model.language.value]).toEqual([null, 'en'])
        release()
        await vi.waitFor(() => {
            expect(model.language.value).toBe('fr')
        })
        expect(editor.storyLanguages.value.map(entry => [entry.code, entry.isShown])).toEqual([['en', false], ['fr', true]])
        expect([editor.canChangeLanguage.value, editor.isShownLanguageEmpty.value]).toEqual([false, true])

        editor.removeShownLanguage()
        release()
        await vi.waitFor(() => {
            expect(model.project.value.languages).toEqual(['en'])
        })
    })

    it('sets right the language of a story of one, at once', async () => {
        const { editor, model, waiting } = await projectEditorOver('# One\nHello.')

        editor.startPicking('change')
        editor.languagePicked.value = 'fr'
        editor.confirmLanguage()
        expect([editor.pickingLanguage.value, waiting.length]).toEqual([null, 0])
        await vi.waitFor(() => {
            expect(model.project.value.languages).toEqual(['fr'])
        })
    })

    it('starts picking afresh each time, and cancels', async () => {
        const { editor } = await projectEditorOver('# One\nHello.')

        editor.startPicking('add')
        editor.languagePicked.value = 'fr'
        editor.cancelPicking()
        editor.startPicking('change')
        expect([editor.pickingLanguage.value, editor.languagePicked.value]).toEqual(['change', ''])
    })

    it('words the language being picked by why it is picked', async () => {
        const { editor } = await projectEditorOver('# One\nHello.')
        const text = messagesIn('en').editor
        const shown = editor.languageForm.value

        editor.startPicking('add')
        const adding = editor.languageForm.value

        editor.startPicking('change')
        expect([shown, adding, editor.languageForm.value]).toEqual([
            null,
            { label: text.languageToAdd, confirm: text.addThisLanguage, help: text.addLanguageHelp },
            { label: text.languageOfStory, confirm: text.changeToThisLanguage, help: text.changeLanguageHelp },
        ])
    })

    it('renames the project from its name, or leaves it as it is when cancelled', async () => {
        const { editor, model } = await projectEditorOver('# One\nHello.')

        editor.startRenaming()
        expect(editor.renaming.value).toBe('The Letter')
        editor.cancelRenaming()
        expect(editor.renaming.value).toBeNull()

        editor.startRenaming()
        editor.renaming.value = 'The Night Letter'
        await editor.confirmRename()
        expect([model.project.value.name, editor.renaming.value]).toEqual(['The Night Letter', null])
    })

    it('moves the focus into the name field once drawn, and back to Rename once the field closes', async () => {
        const { editor, focused } = await projectEditorOver('# One\nHello.')

        editor.startRenaming()
        expect(focused).toEqual([])
        await nextTick()
        expect(focused).toEqual(['name field'])
        editor.cancelRenaming()
        await nextTick()
        expect(focused).toEqual(['name field', 'rename button'])

        editor.startRenaming()
        editor.renaming.value = ' '
        await editor.confirmRename()
        await nextTick()
        expect([editor.renaming.value, focused.at(-1)]).toEqual([' ', 'name field'])
        editor.renaming.value = 'The Night Letter'
        await editor.confirmRename()
        await nextTick()
        expect(focused.at(-1)).toBe('rename button')
    })

    it('offers a backup of the project, named after it', async () => {
        const { editor, files } = await projectEditorOver('# One\nHello.')

        await editor.backUp()
        expect(editor.backupDownload.prepared.value?.fileName).toBe('The Letter backup.zip')
        expect(editor.backupHelp.value).toMatch(/^\(\d+ KB\): the project folder/)
        const backup = await readProjectBackup([...files.values()][0] as Uint8Array<ArrayBuffer>)

        expect(backup.project.name).toBe('The Letter')
    })

    it('opens on the import while the project has no chapter, else on the storyboard', () => {
        expect(startingTab(0)).toBe('import')
        expect(startingTab(2)).toBe('storyboard')
    })

    it('follows the project\'s shortcuts, held with a modifier, while the shortcuts\' panel is closed', async () => {
        const { shortcuts, followed, press } = await projectEditorOver('# One\nHello.')

        expect(press('g')).toBe(false)
        expect(followed).toEqual([])
        expect(press('g', { alt: true })).toBe(true)
        expect(press('q', { ctrl: true })).toBe(false)
        expect(press('p', { alt: true })).toBe(false)
        expect(followed).toEqual(['goToBoard', null, 'togglePanel'])

        shortcuts.openPanel()
        expect(press('g', { alt: true })).toBe(false)
        expect(followed).toHaveLength(3)
    })
})
