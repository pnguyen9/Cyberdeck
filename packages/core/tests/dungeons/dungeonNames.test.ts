import { describe, expect, it } from 'vitest'
import {
    applyDefinitions,
    applyImport,
    createProject,
    definitionsText,
    dungeonPictures,
    dungeonsPlaying,
    indexNames,
    markPhrases,
    nameWarnings,
    playPlacesOf,
    previewDefinitions,
    previewImport,
    storyFlow,
    unusedNames,
    type ProjectDocument,
    type StoredDungeon,
} from '../../src/index'
import { englishStoryWords } from '../englishStoryWords'
import { monospaceLayout } from '../monospaceLayout'
import { required } from '../../src/shared/required'

const NOW = '2026-12-19T12:00:00.000Z'

const DEFINITIONS = [
    '[decision: Brass key = Lost | Found]',
    '[dungeon: Undercroft]',
    '# # # # #',
    '# S . R #',
    '# L # D #',
    '# # # # #',
    '[end]',
    '[at R: play Rats, once]',
    '[at L: door, locked until Brass key is Found, play Rats]',
    '[at D: way out = Drain]',
    '[view: Undercroft 2,2 facing east = cellar-door]',
    '[dungeon: Attic]',
    '# # #',
    '# S #',
    '# U #',
    '[end]',
    '[at U: way out = Ladder]',
]

function projectFrom(lines: readonly string[]) {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const project = createProject({ name: 'Game', locale: 'en' }, environment)
    const preview = previewImport(lines.join('\n'), project, monospaceLayout)

    // Unused start letters and a door against rock only warn: the import goes on.
    expect(preview.problems.filter(problem => problem.severity === 'error')).toEqual([])
    const applied = applyImport(preview, project, [], { type: 'newChapters' }, { fileName: null }, environment)
    const documents = [...applied.project.chapterOrder, ...applied.project.sceneOrder]
        .map(id => required(applied.chapters.find(chapter => chapter.id === id)))

    return { project: applied.project, documents, environment }
}

const WALKED = [...DEFINITIONS, '# Chapter', '[set: Brass key = Found]', '[walk: Undercroft from S facing east]', 'Out.', '# Scene: Rats', 'Rats.', '']
const NOT_WALKED = [...DEFINITIONS, '# Chapter', 'No walk.', '# Scene: Rats', 'Rats.', '']

const dungeonNamed = (project: ProjectDocument, name: string): StoredDungeon =>
    required(project.dungeons?.find(dungeon => dungeon.name === name))

describe('the names a dungeon uses', () => {
    it('lists dungeons in the index, walked at their walks, their marks’ uses there with their letters', () => {
        const { project, documents } = projectFrom(WALKED)
        const index = indexNames(project, documents)
        const usesOf = (kind: string, name: string) => required(index.find(entry => entry.kind === kind && entry.name === name)).uses
        const walkId = required(documents[0]?.nodes[1]).id

        expect(usesOf('dungeon', 'Undercroft')).toEqual([{ role: 'walked', documentId: documents[0]?.id, nodeId: walkId }])
        expect(usesOf('dungeon', 'Attic')).toEqual([])
        expect(usesOf('scene', 'Rats').map(entry => [entry.role, entry.mark])).toEqual([['played', 'R'], ['played', 'L']])
        expect(usesOf('decision', 'Brass key').map(entry => [entry.role, entry.mark])).toEqual([['set', undefined], ['tested', 'L']])
        expect(usesOf('decision', 'Undercroft').map(entry => [entry.role, entry.mark])).toEqual([['set', 'D']])
    })

    it('says a dungeon nobody walks, and neither a scene its marks play nor its untested decision', () => {
        const { project, documents } = projectFrom(WALKED)
        const chapters = documents.filter(document => project.chapterOrder.includes(document.id))
        const scenes = documents.filter(document => project.sceneOrder.includes(document.id))
        const warnings = nameWarnings(indexNames(project, documents), project, storyFlow(chapters, scenes))

        expect(warnings.map(warning => [warning.code, warning.name.name])).toEqual([['dungeonNeverWalked', 'Attic']])
    })

    it('keeps a dungeon’s decision, its ways out, what its marks test and its views, walked or not', () => {
        const { project, documents } = projectFrom(NOT_WALKED)

        expect(unusedNames(project, documents)).toEqual([])
    })

    it('names the dungeons whose marks play a scene', () => {
        const { project, documents } = projectFrom(NOT_WALKED)
        const rats = required(documents.find(document => document.title === 'Rats'))

        expect(dungeonsPlaying(project, rats.id).map(dungeon => dungeon.name)).toEqual(['Undercroft'])
        expect(dungeonsPlaying(project, 'elsewhere')).toEqual([])
    })

    it('finds where a scene is played from: each play, and one walk for each dungeon a document walks', () => {
        const { project, documents } = projectFrom([
            ...DEFINITIONS,
            '# Chapter',
            '[set: Brass key = Found]',
            '[play: Rats]',
            '[walk: Undercroft from S facing east]',
            '[walk: Undercroft from S facing south, menu Camp]',
            '[walk: Attic from S facing south, menu Camp]',
            '# Scene: Rats',
            'Rats.',
            '# Scene: Camp',
            'Camp.',
            '',
        ])
        const placesOf = (title: string) => {
            const scene = required(documents.find(document => document.title === title))

            return playPlacesOf(project, documents, scene.id).map(place => [place.chapter.title, place.dungeon?.name ?? null])
        }

        expect(placesOf('Rats')).toEqual([['Chapter', null], ['Chapter', 'Undercroft']])
        expect(placesOf('Camp')).toEqual([['Chapter', 'Undercroft'], ['Chapter', 'Attic']])
    })

    it('gives the pictures a dungeon is drawn with, and each mark’s phrases', () => {
        const { project, documents } = projectFrom(NOT_WALKED)
        const undercroft = dungeonNamed(project, 'Undercroft')
        const background = required(project.backgrounds.find(entry => entry.name === 'cellar-door'))

        expect(dungeonPictures(undercroft, project.characters)).toEqual([{ kind: 'view', backgroundId: background.id, square: '2,2', facing: 'east' }])
        expect(dungeonPictures(dungeonNamed(project, 'Attic'), project.characters)).toEqual([])
        expect(undercroft.marks.map(mark => markPhrases(mark, undercroft, project, documents))).toEqual([
            ['play Rats', 'once'],
            ['door', 'locked until Brass key is Found', 'play Rats'],
            ['way out = Drain'],
        ])
    })
})

describe('a dungeon in the definitions, edited', () => {
    const { project, documents, environment } = projectFrom(NOT_WALKED)
    const places = { documents, words: englishStoryWords }
    const text = definitionsText(project, documents)

    it('keeps a decision a mark tests while no walk goes there', () => {
        const preview = previewDefinitions(text.replace('[decision: Brass key = Lost | Found]\n', ''), project, places, monospaceLayout)

        expect(preview.problems.filter(problem => problem.severity === 'error'))
            .toEqual([{ severity: 'error', code: 'definitionStillUsed', line: 0, subject: 'Brass key' }])
    })

    it('keeps a dungeon whose lines are taken out, as a list is kept', () => {
        const attic = text.slice(text.indexOf('[dungeon: Attic]'))
        const preview = previewDefinitions(text.replace(attic, ''), project, places, monospaceLayout)

        expect(preview.hasErrors).toBe(false)
        expect(applyDefinitions(preview, project, environment).dungeons?.map(dungeon => dungeon.name)).toEqual(['Undercroft', 'Attic'])
    })
})
