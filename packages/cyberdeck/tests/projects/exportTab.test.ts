import { previewImport, readGameArchive } from '@cyberdeck/core'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, reactive } from 'vue'
import { storyWords } from '../../src/i18n/storyWords'
import { createNewProject, OpenProject } from '../../src/projects/session/openProject'
import { createProjectModel } from '../../src/projects/session/projectModel'
import { useExportTab } from '../../src/projects/useExportTab'
import { memoryLinks } from './memoryLinks'
import { memoryProjectStore } from '../../src/platform/memoryProjectStore'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const NOW = '2026-12-10T12:00:00.000Z'
const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

/** The export tab over a project of the text given, held in memory, with the files it offered. */
async function exportTabOver(text: string) {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)

    await open.importText(previewImport(text, open.project, layout), { type: 'newChapters' }, null)
    const model = createProjectModel(open, error => String(error))
    const { links, files } = memoryLinks()
    const settings = reactive({ paragraphsAsWritten: false })
    const exportTab = inScope(() => useExportTab({
        ...model,
        now: () => new Date(NOW),
        layout,
        downloadLinks: links,
        paragraphsAsWritten: () => settings.paragraphsAsWritten,
        changeParagraphsAsWritten: (asWritten: boolean) => {
            settings.paragraphsAsWritten = asWritten
        },
        locale: () => 'en',
        messages: () => messagesIn('en').details,
        common: () => messagesIn('en').common,
    }))

    return { exportTab, model, files, settings }
}

/** The French text of the first chapter, imported in its place: the second has none yet. */
async function translateFirstChapter(model: ReturnType<typeof createProjectModel>) {
    await model.act(() => model.open.showLanguage('fr'))
    const preview = previewImport('[import: story fr]\n# Un\nBonjour.', model.open.project, layout, {
        language: 'fr',
        places: { documents: model.open.documents, words: storyWords.en },
        scenes: model.open.scenes,
    })

    await model.act(() => model.open.importText(preview, { type: 'newChapters' }, null))
}

describe('export tab', () => {
    it('exports the whole game under its release, the file named after the project', async () => {
        const { exportTab, model, files } = await exportTabOver('# One\nHello.\n# Two\nGoodbye.')

        expect(exportTab.chapterChoices.value.map(chapter => [chapter.title, chapter.isIncluded])).toEqual([['One', true], ['Two', true]])
        expect([exportTab.isLeavingOut.value, exportTab.canExport.value, exportTab.scenesText.value]).toEqual([false, true, null])
        await exportTab.exportGame()
        expect(model.errorMessage.value).toBeNull()
        expect(exportTab.download.prepared.value?.fileName).toBe('The Letter 1.0.zip')
        expect(exportTab.downloadSize.value).toMatch(/^\d+ KB$/)
        const game = await readGameArchive([...files.values()][0] as Uint8Array<ArrayBuffer>)

        expect([game.chapters.length, game.manifest.release]).toEqual([2, '1.0'])
    })

    it('names the chapters exported in the file when some are left out, and forgets the file once a choice changes', async () => {
        const { exportTab, files } = await exportTabOver('# One\nHello.\n# Two\nGoodbye.\n# Three\nThe end.')
        const [, two] = exportTab.chapterChoices.value

        exportTab.setIncluded(String(two?.id), false)
        expect(exportTab.isLeavingOut.value).toBe(true)
        expect(exportTab.leftOutChapters.value).toBe('counted')
        await exportTab.exportGame()
        expect(exportTab.download.prepared.value?.fileName).toBe('The Letter 1.0 - One, Three.zip')

        exportTab.chooseLeftOut('named')
        expect([exportTab.leftOutChapters.value, exportTab.download.prepared.value, files.size]).toEqual(['named', null, 0])
    })

    it('says which scenes and dungeons the game carries, those the chapters ticked reach', async () => {
        const cellar = ['[dungeon: Cellar]', '# # # #', '# S D #', '# # # #', '[end]', '[at D: way out = Drain]']
        const chapters = ['# One', '[play: Intro]', 'Hello.', '# Two', '[walk: Cellar from S facing east]', 'Out.']
        const scenes = ['# Scene: Intro', 'Hi.', '# Scene: Rats', 'Rats!']
        const { exportTab } = await exportTabOver([...cellar, ...chapters, ...scenes].join('\n'))
        const [one, two] = exportTab.chapterChoices.value.map(chapter => chapter.id)
        const texts = () => [exportTab.scenesText.value, exportTab.dungeonsText.value]

        expect(texts()).toEqual(['The game carries the 2 scenes too (Intro and Rats).', null])
        exportTab.setIncluded(String(two), false)
        expect(texts()).toEqual([
            'The game carries 1 of the 2 scenes, the one played by the chapters ticked (Intro).',
            'The dungeon Cellar stays out of the game: no chapter ticked walks it.',
        ])
        exportTab.setIncluded(String(two), true)
        exportTab.setIncluded(String(one), false)
        expect(texts()).toEqual(['The game leaves the 2 scenes out: no chapter ticked plays them.', null])
    })

    it('counts the scenes the game carries, without their titles, past five', async () => {
        const played = ['A', 'B', 'C', 'D', 'E', 'F']
        const chapters = ['# One', ...played.map(title => `[play: ${title}]`), 'Hello.', '# Two', '[play: G]', 'Bye.']
        const scenes = [...played, 'G'].flatMap(title => [`# Scene: ${title}`, 'Hi.'])
        const { exportTab } = await exportTabOver([...chapters, ...scenes].join('\n'))
        const two = exportTab.chapterChoices.value[1]?.id

        expect(exportTab.scenesText.value).toBe('The game carries all 7 scenes too.')
        exportTab.setIncluded(String(two), false)
        expect(exportTab.scenesText.value).toBe('The game carries 6 of the 7 scenes, those played by the chapters ticked.')
    })

    it('holds the export while no chapter is ticked or the release is empty', async () => {
        const { exportTab } = await exportTabOver('# One\nHello.')
        const chapterId = String(exportTab.chapterChoices.value[0]?.id)

        exportTab.editRelease('  ')
        expect(exportTab.canExport.value).toBe(false)
        exportTab.editRelease('2.0')
        exportTab.setIncluded(chapterId, false)
        expect(exportTab.canExport.value).toBe(false)
        exportTab.setIncluded(chapterId, true)
        expect([exportTab.release.value, exportTab.canExport.value]).toEqual(['2.0', true])
    })

    it('ships a language only once every chapter exported has its text, the first always', async () => {
        const { exportTab, model } = await exportTabOver('# One\nHello.\n# Two\nGoodbye.')

        await translateFirstChapter(model)
        expect(exportTab.languageChoices.value.map(entry => [entry.code, entry.isShipped, entry.isLocked, entry.note, entry.isWarning])).toEqual([
            ['en', true, true, 'the story’s first language: always in the game', false],
            ['fr', false, true, 'not written yet in it: Two. Translate it, or untick it above, for this language to be in the game', false],
        ])
        expect(exportTab.storyTextLabel.value).toBe('Export the story as text, in French')

        exportTab.setIncluded(String(exportTab.chapterChoices.value[1]?.id), false)
        expect(exportTab.languageChoices.value.map(entry => [entry.code, entry.isShipped, entry.isLocked, entry.note])).toEqual([
            ['en', true, true, 'the story’s first language: always in the game'],
            ['fr', true, false, null],
        ])
        exportTab.setLanguageShipped('fr', false)
        expect(exportTab.shippedLanguages.value).toEqual(['en'])
    })

    it('warns when the first language lacks a chapter exported, holding the export', async () => {
        const { exportTab, model } = await exportTabOver('# One\nHello.')

        await translateFirstChapter(model)
        const preview = previewImport('# Deux\nAu revoir.', model.open.project, layout, {
            language: 'fr',
            places: { documents: model.open.documents, words: storyWords.en },
            scenes: model.open.scenes,
        })

        await model.act(() => model.open.importText(preview, { type: 'newChapters' }, null))
        expect(exportTab.languageChoices.value.map(entry => [entry.code, entry.isLocked, entry.note, entry.isWarning])).toEqual([
            ['en', true, 'still to write in this language: Deux. Write it, or untick it above', true],
            ['fr', false, null, false],
        ])
        expect(exportTab.canExport.value).toBe(false)
    })

    it('offers the story as text in the language shown, its paragraphs as the author chose', async () => {
        const { exportTab, files, settings } = await exportTabOver('# One\nHello.')

        exportTab.chooseParagraphsAsWritten(true)
        expect(settings.paragraphsAsWritten).toBe(true)
        exportTab.exportStoryText()
        expect(exportTab.textDownload.prepared.value?.fileName).toBe('The Letter.txt')
        expect([...files.values()][0]).toContain('# One')
    })

    it('forgets the text prepared once the way of writing paragraphs changes', async () => {
        const { exportTab, settings } = await exportTabOver('# One\nHello.')

        exportTab.exportStoryText()
        expect(exportTab.textDownload.prepared.value).not.toBeNull()
        settings.paragraphsAsWritten = true
        await nextTick()
        expect(exportTab.textDownload.prepared.value).toBeNull()
    })
})
