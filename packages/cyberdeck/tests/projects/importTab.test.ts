import type { Locale } from '@cyberdeck/stage'
import { createFakeTimers, inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { storyWords } from '../../src/i18n/storyWords'
import { problemMessage } from '../../src/i18n/problemSentences'
import { createImportDraft } from '../../src/projects/importDraft'
import { createNewProject, OpenProject } from '../../src/projects/session/openProject'
import { createProjectModel } from '../../src/projects/session/projectModel'
import { PREVIEW_DELAY_MILLISECONDS, useImportTab } from '../../src/projects/useImportTab'
import { memoryProjectStore } from '../../src/platform/memoryProjectStore'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const NOW = '2026-12-10T12:00:00.000Z'
const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

/** The import tab over an empty project held in memory, with how many times it said a text was imported. */
async function importTabOver(locale: Locale = 'en') {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)
    const model = createProjectModel(open, error => String(error))
    const timers = createFakeTimers()
    const draft = createImportDraft()
    const imported = { count: 0 }
    const importTab = inScope(() => useImportTab({
        ...model,
        draft,
        scheduler: timers.scheduler,
        layout,
        locale: () => locale,
        messages: () => messagesIn(locale).import,
        common: () => messagesIn(locale).common,
        words: () => storyWords[locale],
        describeProblem: problem => problemMessage(problem, locale),
        onImported: () => {
            imported.count++
        },
    }))

    /** Types the text, then lets the preview's pause go by. */
    async function type(text: string) {
        importTab.editText(text)
        await nextTick()
        await timers.pass(PREVIEW_DELAY_MILLISECONDS)
    }

    return { importTab, model, draft, timers, imported, type }
}

describe('import tab', () => {
    it.each([
        { locale: 'en', opening: '# Chapter 1 — The Letter' },
        { locale: 'fr', opening: '# Chapitre 1 — La lettre' },
    ] as const)('offers the sample story in the author\'s language ($locale), ready to import', async ({ locale, opening }) => {
        const { importTab, draft, timers } = await importTabOver(locale)

        importTab.takeSampleStory()
        await nextTick()
        await timers.pass(PREVIEW_DELAY_MILLISECONDS)
        expect(draft.value.text.split('\n')[1]).toBe(opening)
        expect(importTab.errorsText.value).toBeNull()
        expect(importTab.canImport.value).toBe(true)
    })

    it('previews the text once typing pauses, then imports it as new chapters and says so', async () => {
        const { importTab, model, draft, timers, imported } = await importTabOver()

        importTab.editText('# The Letter\nMarie opens the letter.\n\nShe reads it twice.')
        await nextTick()
        expect(importTab.summaryText.value).toBeNull()
        await timers.pass(PREVIEW_DELAY_MILLISECONDS)
        expect(importTab.destination.value).toBe('newChapters')
        expect(importTab.summaryText.value).toBe('1 chapter (The Letter), 2 pages.')
        expect(importTab.canImport.value).toBe(true)

        await importTab.runImport()
        expect(model.message.value).toBe('Imported 1 chapter: The Letter.')
        expect(model.chapters.value.map(chapter => chapter.title)).toEqual(['The Letter'])
        expect(draft.value).toEqual({ text: '', fileName: null })
        expect(imported.count).toBe(1)
    })

    it('imports the text as it is when the import comes before typing pauses, saying what it imported', async () => {
        const { importTab, model, type } = await importTabOver()

        await type('# The Letter\nMarie opens the letter.')
        importTab.editText('# The Night\nThe streets are wet.\n\nShe walks.')
        await nextTick()
        await importTab.runImport()
        expect(model.message.value).toBe('Imported 1 chapter: The Night.')
        expect(model.chapters.value.map(chapter => chapter.title)).toEqual(['The Night'])
    })

    it('holds a text with errors imported before typing pauses', async () => {
        const { importTab, model, draft, imported, type } = await importTabOver()

        await type('# The Letter\nMarie opens the letter.')
        importTab.editText('# The Letter\nMarie opens the letter.\n[if: Mystery is Yes]\nShe knows.\n[end]')
        await nextTick()
        await importTab.runImport()
        expect(model.errorMessage.value).toBeNull()
        expect(model.chapters.value).toEqual([])
        expect(imported.count).toBe(0)
        expect(draft.value.text).toContain('[if: Mystery is Yes]')
        expect(importTab.errorsText.value).toBe('1 error to fix first.')
    })

    it('puts pages the text declares at the end of the last chapter, the message agreeing with their count', async () => {
        const { importTab, model, type } = await importTabOver()

        await type('# The Letter\nMarie opens the letter.')
        await importTab.runImport()
        await type('[import: pages]\nShe reads it twice.')
        expect(importTab.destination.value).toBe('endOfChapter')
        expect(importTab.chapterOptions.value.map(chapter => chapter.title)).toEqual(['The Letter'])
        expect(importTab.summaryText.value).toBe('1 page.')

        await importTab.runImport()
        expect(model.message.value).toBe('Imported 1 page at the end of The Letter.')
    })

    it('names the scenes imported beside the chapters', async () => {
        const { importTab, model, type } = await importTabOver()

        await type('# The Letter\nMarie opens the letter.\n\n# Scene: Caught\nThe guard sees her.')
        expect(importTab.scenesText.value).toBe('Scene: Caught. A scene named like one of the project replaces it.')

        await importTab.runImport()
        expect(model.message.value).toBe('Imported 1 chapter: The Letter. Scene: Caught.')
    })

    it('lists the problems by line and holds the import while errors remain', async () => {
        const { importTab, type } = await importTabOver()

        await type('# The Letter\nMarie opens the letter.\n[if: Mystery is Yes]\nShe knows.\n[end]')
        expect(importTab.problems.value.length).toBeGreaterThan(0)
        expect(importTab.problems.value[0]?.lineLabel).toBe('Line 3')
        expect(importTab.errorsText.value).toBe('1 error to fix first.')
        expect(importTab.canImport.value).toBe(false)
    })

    it('reads an opened text file into the draft, under its name', async () => {
        const { importTab, draft } = await importTabOver()

        await importTab.openFile(new File(['# Night\nThe streets are wet.'], 'night.txt', { type: 'text/plain' }))
        expect(draft.value).toEqual({ text: '# Night\nThe streets are wet.', fileName: 'night.txt' })
        expect(importTab.fileName.value).toBe('night.txt')
    })

    it('refuses a file named as a Word document that is none, naming the file', async () => {
        const { importTab, model, draft } = await importTabOver()

        await importTab.openFile(new File(['plain words'], 'notes.docx'))
        expect(model.errorMessage.value).toBe('Error: notes.docx: this file isn’t a Word document. Open a Word document (.docx) or a text file (.txt)')
        expect(draft.value.fileName).toBeNull()
    })

    it('lets the author choose to replace a chapter, then which one', async () => {
        const { importTab, type } = await importTabOver()

        await type('# One\nFirst.\n\n# Two\nSecond.')
        await importTab.runImport()
        await type('# Two again\nAnother second.')
        importTab.chooseDestination('replaceChapter')
        const [first] = importTab.chapterOptions.value

        expect(importTab.targetChapterId.value).toBe(importTab.chapterOptions.value.at(-1)?.id)
        importTab.chooseChapter(first?.id ?? '')
        expect(importTab.targetChapterId.value).toBe(first?.id)
        expect(importTab.summaryText.value).toBe('1 page, in place of the chapter chosen.')
    })

    it('holds a replacement whose text has no chapter, only a scene', async () => {
        const { importTab, type } = await importTabOver()

        await type('# One\nFirst.')
        await importTab.runImport()
        await type('# Scene: Caught\nThe guard sees her.')
        importTab.chooseDestination('replaceChapter')
        expect(importTab.canImport.value).toBe(false)
        importTab.chooseDestination('newChapters')
        expect(importTab.canImport.value).toBe(true)
    })
})
