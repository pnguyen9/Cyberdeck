import { describe, expect, it } from 'vitest'
import {
    applyImport,
    checkProjectDocument,
    countingEnvironment,
    createProject,
    createStageCatalog,
    exportText,
    importText,
    playerFormatVersion,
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
    '[character: Moth as Wax moth]',
    '# Down',
    '[foes: Moth, Moth, Rat]',
    '[choice: Target on foes]',
    '> Wax moth A = First',
    '> Wax moth B = Second',
    '> Rat = Third',
    '— Moth: Skree.',
]

const FRENCH = [
    '[import: story fr]',
    '[character: Moth as Teigne]',
    '[character: Mother as Mère-Teigne]',
    '# En bas',
    '[foes: Moth, Moth, Rat]',
    '[choice: Target on foes]',
    '> Teigne A = First',
    '> Teigne B = Second',
    '> Rat = Third',
    '— Moth : Skrii.',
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
const characterNamed = (name: string) => required(both.project.characters.find(character => character.name === name))

/** The story as a language's player reads it: the French text laid over the chapter in French. */
function storyIn(language: string) {
    const chapterRead = language === 'fr' ? { ...chapter, nodes: required(both.chapters[0]).nodes } : chapter

    return { project: projectIn(both.project, language), chapters: [chapterRead], assetUrls: new Map<string, string>() }
}

describe('the names players read for a character, by language', () => {
    it('reads `[character: Moth as Teigne]` as the name of a character in the text’s language', () => {
        const imported = importText(FRENCH.join('\n'), { layout: monospaceLayout, locale: 'fr' })

        expect(imported.characterNames).toEqual([
            { sourceLine: 2, name: 'Moth', shownAs: 'Teigne' },
            { sourceLine: 3, name: 'Mother', shownAs: 'Mère-Teigne' },
        ])
        expect(imported.problems.filter(problem => problem.severity === 'error')).toEqual([])
    })

    it('keeps each language’s name, the character keeping the name the tags write', () => {
        expect(characterNamed('Moth').named).toEqual({ en: 'Wax moth', fr: 'Teigne' })
        expect(characterNamed('Mother').named).toEqual({ fr: 'Mère-Teigne' })
        expect(characterNamed('Rat').named).toBeUndefined()
        expect(checkProjectDocument(JSON.parse(JSON.stringify(both.project)), 'project')).toEqual(both.project)
        expect(playerFormatVersion(both.project, [])).toBe('3.13')
    })

    it('shows the name in the language played, else in the first language, else the character’s own', () => {
        const names = (language: string) => {
            const catalog = createStageCatalog(storyIn(language))

            return ['Moth', 'Mother', 'Rat'].map(name => catalog.characterName(characterNamed(name).id))
        }

        expect(names('fr')).toEqual(['Teigne', 'Mère-Teigne', 'Rat'])
        expect(names('en')).toEqual(['Wax moth', 'Mother', 'Rat'])
        expect(names('de')).toEqual(['Wax moth', 'Mother', 'Rat'])
        expect(createStageCatalog(storyIn('fr')).characterWrittenName(characterNamed('Moth').id)).toBe('Moth')
    })

    it('offers the foes’ cards on a choice by the names the language played reads, lettered', () => {
        const offered = (language: string) => {
            const runtime = new StoryRuntime(storyIn(language))

            runtime.start(0)
            const step = runtime.snapshot.step

            return step.type === 'choice' ? step.choice.options.map(option => option.text) : []
        }

        expect(offered('fr')).toEqual(['Teigne A', 'Teigne B', 'Rat'])
        expect(offered('en')).toEqual(['Wax moth A', 'Wax moth B', 'Rat'])
    })

    it('writes each language’s names back in its text', () => {
        expect(exportText(both.project, [], { declareDecisions: true, language: 'fr' })).toContain('[character: Moth as Teigne]')
        expect(exportText(both.project, [], { declareDecisions: true, language: 'fr' })).toContain('[character: Mother as Mère-Teigne]')
        expect(exportText(both.project, [], { declareDecisions: true })).toContain('[character: Moth as Wax moth]')
        expect(exportText(both.project, [], { declareDecisions: true })).not.toContain('Mère-Teigne')
    })
})
