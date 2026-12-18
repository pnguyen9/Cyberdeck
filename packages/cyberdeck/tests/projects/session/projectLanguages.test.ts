import {
    applyImport,
    countingEnvironment,
    createProject,
    previewImport,
    type ChapterDocument,
    type ProjectDocument,
} from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { ProjectLanguages } from '../../../src/projects/session/projectLanguages'

const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

/** The languages of a project imported from this text, held in memory, with what is stored recorded in order. */
function languagesOf(text: string) {
    const environment = countingEnvironment({ date: '2026-12-11T10:00:00.000Z' })
    const created = createProject({ name: 'The Letter', locale: 'en' }, environment)
    const applied = applyImport(previewImport(text, created, layout), created, [], { type: 'newChapters' }, { fileName: null }, environment)
    let project: ProjectDocument = applied.project
    let chapters: ChapterDocument[] = applied.chapters
    const events: string[] = []
    const inOrder = (ids: readonly string[]) => ids.flatMap(id => chapters.find(chapter => chapter.id === id) ?? [])
    const languages = new ProjectLanguages({
        project: () => project,
        storedChapters: () => chapters,
        storedDocuments: () => inOrder([...project.chapterOrder, ...project.sceneOrder]),
        storeDocument: document => {
            events.push(`store ${document.id}`)
            chapters = chapters.map(chapter => chapter.id === document.id ? document : chapter)
            return Promise.resolve()
        },
        saveProject: saved => {
            events.push(`save ${saved.languages.join(' ')}`)
            project = saved
            return Promise.resolve()
        },
        now: () => environment.now(),
    })
    const translate = (language: string, title: string, nodes: ChapterDocument['nodes'] = []) => {
        chapters = chapters.map(chapter => ({ ...chapter, translations: { ...chapter.translations, [language]: { title, nodes } } }))
    }

    return { languages, events, project: () => project, chapters: () => chapters, translate }
}

describe('a project’s languages', () => {
    it('show the first at first, and add a language shown that the story lacks', async () => {
        const { languages, events, project } = languagesOf('# One\nHello.')

        expect(languages.language).toBe('en')

        await languages.show('fr')
        await languages.show('en')
        expect([languages.language, project().languages, events]).toEqual(['en', ['en', 'fr'], ['save en fr']])
    })

    it('take out a language with no text from the chapters and the story, showing the first if it was shown', async () => {
        const { languages, events, project, chapters, translate } = languagesOf('# One\nHello.')

        await languages.show('es')
        translate('es', 'Uno')
        const chapterId = String(chapters()[0]?.id)

        await languages.remove('en')
        await languages.remove('es')
        expect([languages.language, project().languages, chapters()[0]?.translations]).toEqual(['en', ['en'], undefined])
        expect(events).toEqual(['save en es', `store ${chapterId}`, 'save en'])
    })

    it('keep a language that has text', async () => {
        const { languages, events, project, chapters, translate } = languagesOf('# One\nHello.')

        await languages.show('fr')
        translate('fr', 'Un', chapters()[0]?.nodes)

        await languages.remove('fr')
        expect([languages.language, project().languages, events]).toEqual(['fr', ['en', 'fr'], ['save en fr']])
    })

    it('set right the language of a story of one, its endings’ names with it, and of no story of two', async () => {
        const { languages, project } = languagesOf('# One\nHello.\n[ending: Home = Back home]')

        expect(project().endings[0]?.translations).toEqual({ en: 'Back home' })

        await languages.change('fr')
        expect([languages.language, project().locale, project().languages]).toEqual(['fr', 'fr', ['fr']])
        expect(project().endings[0]?.translations).toEqual({ fr: 'Back home' })

        await languages.show('es')
        await languages.change('de')
        expect([project().locale, project().languages]).toEqual(['fr', ['fr', 'es']])
    })

    it('give the chapters and scenes in a language, in the project’s order, hollow where it has no text', async () => {
        const { languages, translate } = languagesOf('# One\nHello.\n# Two\nGoodbye.')

        await languages.show('fr')
        translate('fr', 'Un')

        expect(languages.documentsIn('fr').map(document => [document.title, document.language])).toEqual([
            ['Un', 'fr'],
            ['Un', 'fr'],
        ])
        expect(languages.documentsIn('en').map(document => document.title)).toEqual(['One', 'Two'])
    })
})
