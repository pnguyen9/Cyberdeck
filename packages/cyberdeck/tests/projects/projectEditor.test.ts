import { previewImport, readProjectBackup } from '@cyberdeck/core'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { editorMessages } from '../../src/i18n/editorMessages'
import { createNewProject, OpenProject } from '../../src/projects/openProject'
import { createProjectModel } from '../../src/projects/projectModel'
import { useProjectEditor } from '../../src/projects/useProjectEditor'
import { memoryLinks } from './memoryLinks'
import { memoryProjectStore } from './memoryProjectStore'

afterEach(stopScopes)

const NOW = '2026-12-10T12:00:00.000Z'
const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

/**
 * The editor's header over a project of the text given, held in memory. What waits for unsaved work
 * is held until `release` lets it go.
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
    const editor = inScope(() => useProjectEditor({
        ...model,
        whenFree: proceed => waiting.push(proceed),
        now: () => new Date(NOW),
        downloadLinks: links,
        locale: () => 'en',
        messages: () => editorMessages.en,
    }))

    function release() {
        waiting.splice(0).forEach(proceed => {
            proceed()
        })
    }

    return { editor, model, files, waiting, release }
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

    it('offers a backup of the project, named after it', async () => {
        const { editor, files } = await projectEditorOver('# One\nHello.')

        await editor.backUp()
        expect(editor.backupDownload.prepared.value?.fileName).toBe('The Letter backup.zip')
        const backup = await readProjectBackup([...files.values()][0] as Uint8Array<ArrayBuffer>)

        expect(backup.project.name).toBe('The Letter')
    })
})
