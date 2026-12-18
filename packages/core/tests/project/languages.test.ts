import { describe, expect, it } from 'vitest'
import {
    countingEnvironment,
    type Environment,
    applyImport,
    chapterIn,
    createGameArchive,
    createProject,
    languageCode,
    languageNameOrCode,
    languagesOf,
    previewImport,
    projectIn,
    readGameArchive,
    withTextOf,
    type ChapterDocument,
    type ProjectDocument,
} from '../../src/index'
import { monospaceLayout } from '../monospaceLayout'
import { englishStoryWords } from '../englishStoryWords'
import { required } from '../../src/shared/required'
import { omit } from '../../src/shared/omit'

const ENGLISH = `[import: story]
# The Letter
[choice: Answer]
> Yes = Accept
> No = Refuse
The classroom was empty.
[play: Caught]
# The Roof
The wind was cold.
# Scene: Caught
Caught!
[ending: The Empty Room]`

const FRENCH = `[import: story fr]
# La Lettre
[choice: Answer]
> Oui = Accept
> Non = Refuse
La salle était vide.
[play: Caught]
# Scene: Caught
Pris !
[ending: The Empty Room = La Chambre vide]`

/** Imports a text in a language as the editor does: chapters as views in it, put back in their documents. */
function importIn(text: string, project: ProjectDocument, stored: readonly ChapterDocument[], language: string, environment: Environment) {
    const views = [...project.chapterOrder, ...project.sceneOrder].map(id =>
        chapterIn(required(stored.find(chapter => chapter.id === id)), language, project))
    const places = { documents: views, words: englishStoryWords }
    const preview = previewImport(text, project, monospaceLayout, { language, scenes: views, places })

    expect(preview.problems.filter(problem => problem.severity === 'error')).toEqual([])
    const applied = applyImport(
        preview,
        project,
        views.filter(view => project.chapterOrder.includes(view.id)),
        { type: 'newChapters' },
        { fileName: null },
        environment,
    )
    const byId = new Map(stored.map(chapter => [chapter.id, chapter]))

    for (const chapter of applied.chapters) {
        byId.set(chapter.id, withTextOf(byId.get(chapter.id), chapter, applied.project))
    }
    return { project: applied.project, chapters: [...byId.values()] }
}

function storyInTwoLanguages() {
    const environment = countingEnvironment()
    const english = importIn(ENGLISH, createProject({ name: 'Letter', locale: 'en' }, environment), [], 'en', environment)

    return { english, both: importIn(FRENCH, english.project, english.chapters, 'fr', environment), environment }
}

describe('a story in several languages', () => {
    it('lays a translation over the chapters by their place, the scenes by their name, leaving the rest hollow', () => {
        const { english, both } = storyInTwoLanguages()

        expect(languagesOf(both.project)).toEqual(['en', 'fr'])
        expect(both.project.chapterOrder).toEqual(english.project.chapterOrder)
        expect(both.project.sceneOrder).toEqual(english.project.sceneOrder)
        const [letter, roof] = both.project.chapterOrder.map(id => required(both.chapters.find(chapter => chapter.id === id)))

        expect(chapterIn(required(letter), 'en', both.project).title).toBe('The Letter')
        expect(chapterIn(required(letter), 'fr', both.project).title).toBe('La Lettre')
        expect(chapterIn(required(roof), 'fr', both.project)).toMatchObject({ title: 'The Roof', hollow: true, nodes: [] })
        const scene = required(both.chapters.find(chapter => chapter.id === both.project.sceneOrder[0]))

        expect(chapterIn(scene, 'fr', both.project).nodes.some(node => node.type === 'page' && node.text === 'Pris !')).toBe(true)
    })

    it('shares the names: the same decision, its values given by options of each language; an ending read in each', () => {
        const { both } = storyInTwoLanguages()

        expect(both.project.decisions.map(decision => decision.values.map(value => value.name))).toEqual([['Accept', 'Refuse']])
        expect(both.project.endings).toEqual([{ id: expect.any(String), name: 'The Empty Room', translations: { fr: 'La Chambre vide' } }])
        expect(required(projectIn(both.project, 'fr').endings[0]).name).toBe('La Chambre vide')
        expect(required(projectIn(both.project, 'en').endings[0]).name).toBe('The Empty Room')
    })

    it('takes a chapter new to the story from any language, hollow in the others', () => {
        const { both, environment } = storyInTwoLanguages()
        const more = importIn('# Le Toit\nLe vent.\n# Le Retour\nRetour.', both.project, both.chapters, 'fr', environment)

        // The roof was hollow in French: the first new chapter fills it, the second is new to the story.
        expect(more.project.chapterOrder.length).toBe(3)
        const added = required(more.chapters.find(chapter => chapter.id === more.project.chapterOrder[2]))

        expect([chapterIn(added, 'fr', more.project).title, chapterIn(added, 'en', more.project).hollow]).toEqual(['Le Retour', true])
    })

    it('takes an empty chapter begun in the first language as written in it, hollow in the others', () => {
        const { both } = storyInTwoLanguages()
        const roof = required(both.chapters[0])
        const added = withTextOf(undefined, { ...roof, id: 'new', title: 'The Cellar', nodes: [], language: 'en' }, both.project)

        expect([chapterIn(added, 'en', both.project).hollow, chapterIn(added, 'fr', both.project).hollow]).toEqual([undefined, true])
    })

    it('ships only languages with a text for every chapter shipped and every scene, the first always', async () => {
        const { both } = storyInTwoLanguages()
        const archive = (includedChapterIds: readonly string[], languages?: readonly string[]) =>
            createGameArchive({
                project: both.project,
                chapters: both.chapters,
                includedChapterIds,
                ...(languages === undefined ? {} : { languages }),
                readAsset: () => Promise.resolve(new Uint8Array()),
                release: '1.0',
                exportedAt: new Date('2026-11-05T10:00:00Z'),
            })

        await expect(archive(both.project.chapterOrder)).rejects.toThrow('The Roof is not written in fr yet')
        await expect(archive(both.project.chapterOrder, ['fr'])).rejects.toThrow('first language')
        const english = await readGameArchive(await archive(both.project.chapterOrder, ['en']))

        expect([english.manifest.project.languages, english.manifest.project.formatVersion]).toEqual([['en'], '1.1'])
        const game = await readGameArchive(await archive([required(both.project.chapterOrder[0])]))

        expect([game.manifest.project.languages, game.manifest.project.formatVersion]).toEqual([['en', 'fr'], '2.0'])
        expect(chapterIn(required(game.chapters[0]), 'fr', game.manifest.project).title).toBe('La Lettre')
    })

    it('knows a language by its standard code, language, script and region only, and no made-up one', () => {
        expect(['fr', 'pt-br', 'zh-Hant', 'en-US-POSIX', 'zh-Hant-TW-x-foo', 'fr-XX', 'zxx', 'xx', 'french', ''].map(languageCode))
            .toEqual(['fr', 'pt-BR', 'zh-Hant', 'en-US', 'zh-Hant-TW', null, null, null, null, null])
    })

    it('names a language in another language, or by its code when it has no name', () => {
        expect([languageNameOrCode('fr', 'en'), languageNameOrCode('fr', 'fr'), languageNameOrCode('xx', 'en')]).toEqual(['French', 'français', 'xx'])
    })

    it('lays a whole story in another language over the story by place, translated chapters included', () => {
        const { both, environment } = storyInTwoLanguages()
        const text = '[import: story fr]\n# La Lettre encore\nVide.\n# Le Toit\nLe vent.'
        const whole = importIn(text, both.project, both.chapters, 'fr', environment)

        expect(whole.project.chapterOrder).toEqual(both.project.chapterOrder)
        expect(
            whole.project.chapterOrder.map(
                id => chapterIn(required(whole.chapters.find(chapter => chapter.id === id)), 'fr', whole.project).title,
            ),
        ).toEqual(['La Lettre encore', 'Le Toit'])
    })

    it('keeps a chapter hollow when only its title or its condition changes', () => {
        const { both } = storyInTwoLanguages()
        const roof = required(both.chapters.find(chapter => chapter.id === both.project.chapterOrder[1]))
        const renamed = withTextOf(roof, { ...chapterIn(roof, 'fr', both.project), title: 'Le Toit' }, both.project)

        expect(chapterIn(renamed, 'fr', both.project)).toMatchObject({ title: 'Le Toit', hollow: true })
        const hollowInFirst = withTextOf(undefined, { ...roof, id: 'new', title: 'Nouveau', nodes: [], language: 'fr' }, both.project)
        const firstText = omit(hollowInFirst, 'translations')
        const conditioned = withTextOf(hollowInFirst, firstText, both.project)

        expect(chapterIn(conditioned, 'en', both.project).hollow).toBe(true)
    })
})
