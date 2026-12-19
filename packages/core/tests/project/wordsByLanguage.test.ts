import { describe, expect, it } from 'vitest'
import {
    applyDefinitions,
    applyImport,
    checkProjectDocument,
    countingEnvironment,
    createProject,
    definitionsText,
    exportText,
    gameWordsIn,
    importText,
    journalOf,
    playerFormatVersion,
    previewDefinitions,
    previewImport,
    projectIn,
    StoryRuntime,
    type ChapterDocument,
    type ProjectDocument,
} from '../../src/index'
import { required } from '../../src/shared/required'
import { monospaceLayout } from '../monospaceLayout'
import { englishStoryWords } from '../englishStoryWords'

const ENGLISH = [
    '[decision: Foe = Rat | Moth as the moth]',
    '[decision multi: Bag = Salve | Key]',
    '[counter: Candle = 4]',
    '[shown: Bag, Candle as Candle left]',
    '# Down',
    '[set: Foe = Rat]',
    '[set: Bag = Salve]',
    'A {Foe} attacks.',
    '[set: Foe = Moth]',
    'A {Foe} attacks.',
]

const FRENCH = [
    '[import: story fr]',
    '[decision: Foe = Rat as rat | Moth as teigne]',
    '[decision multi: Bag = Salve as Onguent | Key]',
    '[counter: Candle = 4]',
    '[shown: Bag as Besace, Candle as Bougie]',
    '# En bas',
    '[set: Foe = Rat]',
    '[set: Bag = Salve]',
    'Un {Foe} attaque.',
    '[set: Foe = Moth]',
    'Une {Foe} attaque.',
]

const environment = countingEnvironment()

/** A text imported in a language into a project, as the editor's import does, with the chapters it stored. */
function importIn(lines: readonly string[], project: ProjectDocument, chapters: readonly ChapterDocument[], language: string) {
    const preview = previewImport(lines.join('\n'), project, monospaceLayout, { language, places: { documents: chapters, words: englishStoryWords } })

    expect(preview.problems.filter(problem => problem.severity === 'error')).toEqual([])
    return applyImport(preview, project, chapters, { type: 'newChapters' }, { fileName: null }, environment)
}

const english = importIn(ENGLISH, createProject({ name: 'Cellar', locale: 'en' }, environment), [], 'en')
const both = importIn(FRENCH, english.project, english.chapters, 'fr')
const chapter = required(english.chapters[0])
/** The chapter as each language reads it: its own nodes, or the French text laid over it. */
const chapterIn = (language: string): ChapterDocument => language === 'fr' ? { ...chapter, nodes: required(both.chapters[0]).nodes } : chapter

/** The pages a language's player reads. */
function pagesIn(language: string): string[] {
    const runtime = new StoryRuntime({ project: projectIn(both.project, language), chapters: [chapterIn(language)], assetUrls: new Map() })
    const pages: string[] = []

    runtime.start(0)

    while (runtime.snapshot.step.type === 'page') {
        pages.push(runtime.snapshot.step.page.text)
        runtime.next()
    }
    return pages
}

describe('words players read for values and for the Journal’s names, by language', () => {
    it('reads `as` after a value or a name shown, the value or the name staying as the story knows it', () => {
        const imported = importText(ENGLISH.join('\n'), { layout: monospaceLayout, locale: 'en' })

        expect(imported.decisions[0]).toMatchObject({ name: 'Foe', values: ['Rat', 'Moth'], shownAs: { Moth: 'the moth' } })
        expect(imported.shown[0]).toMatchObject({ names: ['Bag', 'Candle'], shownAs: { Candle: 'Candle left' } })
    })

    it('keeps each language’s words, a translation replacing only its own', () => {
        const foe = required(both.project.decisions.find(decision => decision.name === 'Foe'))
        const candle = required(both.project.counters[0]).id

        expect(foe.values.map(value => value.shownAs)).toEqual([{ fr: 'rat' }, { en: 'the moth', fr: 'teigne' }])
        expect(both.project.shown.names?.[candle]).toEqual({ en: 'Candle left', fr: 'Bougie' })
        expect(checkProjectDocument(JSON.parse(JSON.stringify(both.project)), 'project')).toEqual(both.project)
        expect(playerFormatVersion(both.project, [])).toBe('3.13')
    })

    it('shows a value in the language played, else in the first language, else by its name', () => {
        expect(pagesIn('fr')).toEqual(['Un rat attaque.', 'Une teigne attaque.'])
        expect(pagesIn('en')).toEqual(['A Rat attacks.', 'A the moth attacks.'])
    })

    it('names what the Journal shows, and its values, in the language played', () => {
        const bag = required(both.project.decisions.find(decision => decision.name === 'Bag'))
        const held = { decisions: { [bag.id]: [required(bag.values[0]).id] }, counters: {}, names: {} }
        const entries = (language: string) => journalOf(projectIn(both.project, language), held, []).entries.map(entry => [entry.name, ...entry.items])

        expect(entries('fr')).toEqual([['Besace', 'Onguent'], ['Bougie', '4']])
        expect(entries('en')).toEqual([['Bag', 'Salve'], ['Candle left', '4']])
    })

    it('writes each language’s words back in its text', () => {
        const inFrench = exportText(both.project, [], { declareDecisions: true, language: 'fr' })
        const inEnglish = exportText(both.project, [], { declareDecisions: true })

        expect(inFrench).toContain('[decision: Foe = Rat as rat | Moth as teigne]')
        expect(inFrench).toContain('[shown: Bag as Besace, Candle as Bougie]')
        expect(inEnglish).toContain('[decision: Foe = Rat | Moth as the moth]')
        expect(inEnglish).toContain('[shown: Bag, Candle as Candle left]')
    })

    it('keeps the other languages’ names when the definitions are edited', () => {
        const documents = [chapter]
        const text = definitionsText(both.project, documents).replace('Candle as Candle left', 'Candle')
        const preview = previewDefinitions(text, both.project, { documents, words: englishStoryWords }, monospaceLayout)
        const edited = applyDefinitions(preview, both.project, countingEnvironment({ idPrefix: 'edit' }))
        const candle = required(both.project.counters[0]).id

        expect(edited.shown.names?.[candle]).toEqual({ fr: 'Bougie' })
    })
})

describe('the game’s name and description by language', () => {
    const project = {
        ...english.project,
        details: {
            ...english.project.details,
            description: 'A cellar.',
            inLanguages: { fr: { name: 'La Cave', description: 'Une cave.' }, de: { name: 'Der Keller' } },
        },
    }

    it('reads them in the language played, else the story’s own', () => {
        expect(gameWordsIn(project, 'fr')).toEqual({ name: 'La Cave', description: 'Une cave.' })
        expect(gameWordsIn(project, 'de')).toEqual({ name: 'Der Keller', description: 'A cellar.' })
        expect([projectIn(project, 'fr').name, projectIn(project, 'fr').details.description]).toEqual(['La Cave', 'Une cave.'])
        expect(projectIn(project, 'en').name).toBe('Cellar')
        expect(checkProjectDocument(JSON.parse(JSON.stringify(project)), 'project')).toEqual(project)
        expect(playerFormatVersion(project, [])).toBe('3.13')
    })
})
