import { describe, expect, it } from 'vitest'
import {
    applyImport,
    chapterIn,
    checkProjectDocument,
    countingEnvironment,
    createGameArchive,
    createProject,
    exportText,
    importText,
    playerFormatVersion,
    previewImport,
    projectIn,
    readGameArchive,
    renameEntry,
    StoryRuntime,
    type ChapterDocument,
    type ProjectDocument,
    withTextOf,
} from '../../src/index'
import { measuringValues } from '../../src/pagination/measuringValues'
import { stateFromSave, toSave } from '../../src/saves/saveData'
import { checkReferences } from '../../src/importer/checkReferences'
import { withCharacterWords } from '../../src/storing/characterWords'
import { required } from '../../src/shared/required'
import { monospaceLayout } from '../monospaceLayout'
import { englishStoryWords } from '../englishStoryWords'
import { storyFromText } from '../runtime/storyFromText'

const ENGLISH = [
    '[character: Wren (feminine)]',
    '[decision: Foe = Rat | Moth]',
    '[decision: Picking = Wren | Garran]',
    '# Down',
    '— Wren: Ready.',
    '— Garran: Ready.',
    '[set: Foe = Rat]',
    '[set: Picking = Wren]',
    '{Picking} braces {Picking: himself | herself}.',
    '[set: Picking = Garran]',
    '{Picking} braces {Picking: himself | herself}.',
    '[set: Foe = Moth]',
    'The {Foe} is {Foe: dazzled | dazzled}.',
]

const FRENCH = [
    '[import: story fr]',
    '[character: Wren (feminine)]',
    '[character: Garran (masculine)]',
    '[decision: Foe = Rat as le rat | Moth as la teigne (feminine)]',
    '[decision: Picking = Wren | Garran]',
    '# En bas',
    '— Wren : Prête.',
    '— Garran : Prêt.',
    '[set: Foe = Rat]',
    '[set: Picking = Wren]',
    '{Picking} est {Picking: ligoté | ligotée}.',
    '[set: Picking = Garran]',
    '{Picking} est {Picking: ligoté | ligotée}.',
    '[set: Foe = Moth]',
    '{Foe} est {Foe\u00a0: ébloui | éblouie}.',
]

const environment = countingEnvironment()

/** Imports a text in a language as the editor does: chapters as views in it, put back in their documents. */
function importIn(lines: readonly string[], project: ProjectDocument, stored: readonly ChapterDocument[], language: string) {
    const views = project.chapterOrder.map(id => chapterIn(required(stored.find(chapter => chapter.id === id)), language, project))
    const places = { documents: views, words: englishStoryWords }
    const preview = previewImport(lines.join('\n'), project, monospaceLayout, { language, scenes: views, places })

    expect(preview.problems.filter(problem => problem.severity === 'error')).toEqual([])
    const applied = applyImport(preview, project, views, { type: 'newChapters' }, { fileName: null }, environment)
    const byId = new Map(stored.map(chapter => [chapter.id, chapter]))

    for (const chapter of applied.chapters) {
        byId.set(chapter.id, withTextOf(byId.get(chapter.id), chapter, applied.project))
    }
    return { project: applied.project, chapters: [...byId.values()] }
}

const english = importIn(ENGLISH, createProject({ name: 'Cellar', locale: 'en' }, environment), [], 'en')
const both = importIn(FRENCH, english.project, english.chapters, 'fr')
const chapters = both.chapters

/** The pages a language's player reads, from the start or from a state restored. */
function pagesIn(language: string, project: ProjectDocument = both.project, documents: readonly ChapterDocument[] = chapters): string[] {
    const runtime = new StoryRuntime({
        project: projectIn(project, language),
        chapters: documents.map(document => chapterIn(document, language, project)),
        assetUrls: new Map(),
    })
    const pages: string[] = []

    runtime.start(0)

    while (runtime.snapshot.step.type === 'page') {
        pages.push(runtime.snapshot.step.page.text)
        runtime.next()
    }
    return pages
}

/** The problems an English text's import reports, as `code subject`. */
function problemsOf(lines: readonly string[]): string[] {
    const imported = importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

    return [...imported.problems, ...checkReferences(imported)].map(problem => `${problem.code} ${problem.subject ?? ''}`)
}

describe('grammatical gender', () => {
    it('reads a gender after a value’s words or a character’s name, by language', () => {
        const foe = required(both.project.decisions.find(decision => decision.name === 'Foe'))
        const wren = required(both.project.characters.find(character => character.name === 'Wren'))
        const garran = required(both.project.characters.find(character => character.name === 'Garran'))

        expect(foe.values.map(value => [value.shownAs, value.gender])).toEqual([[{ fr: 'le rat' }, undefined], [{ fr: 'la teigne' }, { fr: 'feminine' }]])
        expect([wren.gender, wren.named, garran.gender]).toEqual([{ en: 'feminine', fr: 'feminine' }, undefined, { fr: 'masculine' }])
    })

    it('takes a character’s gender away in a language whose text names the character without one', () => {
        const characters = withCharacterWords(both.project.characters, [{ sourceLine: 1, name: 'wren', shownAs: 'Roitelet' }], 'fr')
        const wren = required(characters.find(character => character.name === 'Wren'))
        const garran = required(characters.find(character => character.name === 'Garran'))
        const garranUndeclared = withCharacterWords([garran], [{ sourceLine: 1, name: 'Garran' }], 'fr')

        expect([wren.gender, wren.named, garran.gender]).toEqual([{ en: 'feminine' }, { fr: 'Roitelet' }, { fr: 'masculine' }])
        expect(garranUndeclared.map(character => 'gender' in character)).toEqual([false])
    })

    it('shows the form agreeing with the value held, or with the character it names', () => {
        expect(pagesIn('en').slice(2)).toEqual(['Wren braces herself.', 'Garran braces himself.', 'The Moth is dazzled.'])
        expect(pagesIn('fr').slice(2)).toEqual(['Wren est ligotée.', 'Garran est ligoté.', 'la teigne est éblouie.'])
    })

    it('takes the first form for a value of no gender, and for values that differ', () => {
        const story = storyFromText([
            '[decision multi: Bag = Salve as salve (feminine) | Key as key (masculine)]',
            '[decision: Thing = Rope]',
            '[set: Bag = Salve]',
            'Held: {Bag: he | she}.',
            '[set: Bag = Key]',
            'Held: {Bag: he | she}.',
            '[set: Thing = Rope]',
            'Held: {Thing: he | she}.',
        ])

        expect(pagesIn('en', story.project, story.chapters)).toEqual(['Held: she.', 'Held: he.', 'Held: he.'])
    })

    it('keeps the genders through the project’s check, an archive and the text written back', async () => {
        const archive = await readGameArchive(await createGameArchive({
            project: both.project,
            chapters,
            includedChapterIds: both.project.chapterOrder,
            readAsset: () => Promise.resolve(new Uint8Array([1])),
            release: '1',
            exportedAt: new Date('2026-12-21T10:00:00Z'),
        }))
        const inFrench = exportText(both.project, chapters.map(document => chapterIn(document, 'fr', both.project)), { declareDecisions: true, language: 'fr' })

        expect(checkProjectDocument(JSON.parse(JSON.stringify(both.project)), 'project')).toEqual(both.project)
        expect(archive.manifest.project.decisions).toEqual(both.project.decisions)
        expect(archive.manifest.project.characters.map(character => character.gender)).toEqual(both.project.characters.map(character => character.gender))
        expect(playerFormatVersion(both.project, chapters)).toBe('3.15')
        expect(inFrench).toContain('[decision: Foe = Rat as le rat | Moth as la teigne (feminine)]')
        expect(inFrench).toContain('[character: Wren (feminine)]')
        expect(inFrench).toContain('{Picking} est {Picking: ligoté | ligotée}.')
        expect(importText(inFrench, { layout: monospaceLayout, locale: 'fr' }).decisions[0]?.gender).toEqual({ Moth: 'feminine' })
    })

    it('agrees again in a game restored from a save', () => {
        const story = {
            project: projectIn(both.project, 'fr'),
            chapters: chapters.map(document => chapterIn(document, 'fr', both.project)),
            assetUrls: new Map<string, string>(),
        }
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        runtime.next()
        runtime.next()
        const save = JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-21T10:00:00.000Z'))) as ReturnType<typeof toSave>
        const restored = new StoryRuntime(story)

        restored.restoreState(stateFromSave(story, save, () => 0))
        expect(save.excerpt).toBe('Wren est ligotée.')
        expect(restored.snapshot.step.type === 'page' ? restored.snapshot.step.page.text : '').toBe('Wren est ligotée.')
    })

    it('keeps an agreement’s forms when its decision is renamed', () => {
        const picking = required(both.project.decisions.find(decision => decision.name === 'Picking'))
        const renamed = required(renameEntry(both.project, chapters, { kind: 'decision', id: picking.id }, 'Chosen', '2026-12-21T10:00:00.000Z'))

        expect(pagesIn('fr', renamed.project, renamed.documents).slice(2, 4)).toEqual(['Wren est ligotée.', 'Garran est ligoté.'])
        const inFrench = renamed.documents.map(document => chapterIn(document, 'fr', renamed.project))

        expect(exportText(renamed.project, inFrench, { declareDecisions: false, language: 'fr' })).toContain('{Chosen} est {Chosen: ligoté | ligotée}.')
    })

    it('cuts pages for the widest form', () => {
        const measure = measuringValues(text => text.length)

        expect(measure('{Foe: a | much wider}')).toBe('much wider'.length)
    })

    it('reports a gender misspelt, and an agreement naming what has no gender or giving forms it cannot read', () => {
        expect(problemsOf([
            '[decision: Foe = Moth as la teigne (féminin)]',
            '[character: Bryn (femenine)]',
            '[counter: Candle = 4]',
            '[decision: Foe2 = Rat | Moth]',
            '[set: Foe = Moth]',
            '[set: Foe2 = Rat]',
            '{Candle: one | two}, {Foe2: a | b | c | d}, {Foe2: a | }, {Nobody: a | b}, {Foe: a | b}.',
        ])).toEqual([
            'misspeltGender féminin',
            'misspeltGender femenine',
            'unknownValue Nobody',
            'invalidAgreement {Candle: one | two}',
            'invalidAgreement {Foe2: a | b | c | d}',
            'invalidAgreement {Foe2: a | }',
        ])
    })
})
