import { describe, expect, it } from 'vitest'
import {
    applyDefinitions,
    applyImport,
    assetsUsedBy,
    checkProjectDocument,
    createProject,
    definitionsText,
    dungeonSquare,
    exportText,
    marksByLetter,
    playerFormatVersion,
    previewDefinitions,
    previewImport,
    squaresMarked,
    unusedNames,
    viewOf,
    type StoredDungeon,
} from '../../src/index'
import { englishStoryWords } from '../englishStoryWords'
import { monospaceLayout } from '../monospaceLayout'
import { required } from '../../src/shared/required'

const NOW = '2026-12-19T12:00:00.000Z'

const STORY = [
    '[import: story en]',
    '[decision: Crate = Closed | Opened]',
    '[decision: Brass key = Lost | Found]',
    '[dungeon: Undercroft, map top right]',
    '# # # # # # #',
    '# S . + . R #',
    '# C # . # L #',
    '# # # D # T #',
    '[end]',
    '[at S: play Rats in the wax]',
    '[at R: play Rats in the wax, once]',
    '[at C: play Old crate, only if Crate is not Opened]',
    '[at L: door, locked until Brass key is Found, play Old crate]',
    '[at D: way out = Drain]',
    '[at T: way out = Trapdoor, only if Brass key is Found]',
    '[view: Undercroft 2,2 facing east = cellar-door]',
    '[view: Undercroft 5,2 facing west = shop-stairs]',
    '# Chapter',
    '[if: Undercroft is Trapdoor]',
    'Up into the shop.',
    '[end]',
    '# Scene: Rats in the wax',
    'Rats.',
    '# Scene: Old crate',
    'A crate.',
    '',
]

/** A new project made from the text, as Cyberdeck's import does. */
function projectFrom(text: string) {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const project = createProject({ name: 'Game', locale: 'en' }, environment)
    const preview = previewImport(text, project, monospaceLayout)

    expect(preview.problems).toEqual([])
    const applied = applyImport(preview, project, [], { type: 'newChapters' }, { fileName: null }, environment)
    const inOrder = (ids: string[]) => ids.map(id => required(applied.chapters.find(chapter => chapter.id === id)))

    return { project: applied.project, chapters: inOrder(applied.project.chapterOrder), scenes: inOrder(applied.project.sceneOrder), environment }
}

const undercroftOf = (project: { dungeons?: StoredDungeon[] }) => required(project.dungeons?.[0])

describe('storing a dungeon', () => {
    const { project, chapters, scenes } = projectFrom(STORY.join('\n'))
    const dungeon = undercroftOf(project)
    const decision = required(project.decisions.find(candidate => candidate.id === dungeon.decisionId))
    const sceneId = (title: string) => required(scenes.find(scene => scene.title === title)).id

    it('keeps the map as drawn and the decision named like the dungeon, its ways out its values', () => {
        expect(dungeon.rows).toEqual(['#######', '#S.+.R#', '#C#.#L#', '###D#T#'])
        expect(dungeon.mapCorner).toBe('top right')
        expect(decision).toMatchObject({ name: 'Undercroft', implicit: true, values: [{ name: 'Drain' }, { name: 'Trapdoor' }] })
    })

    it('names scenes, decisions and values by identifier in the marks', () => {
        const brassKey = required(project.decisions.find(candidate => candidate.name === 'Brass key'))
        const found = { type: 'is', decisionId: brassKey.id, valueId: required(brassKey.values[1]).id, negated: false }

        expect(dungeon.marks.slice(1)).toEqual([
            { letter: 'R', sceneId: sceneId('Rats in the wax'), once: true },
            { letter: 'C', sceneId: sceneId('Old crate'), condition: expect.objectContaining({ type: 'is', negated: true }) as unknown },
            { letter: 'L', sceneId: sceneId('Old crate'), door: { lockedUntil: found } },
            { letter: 'D', wayOutValueId: required(decision.values[0]).id },
            { letter: 'T', wayOutValueId: required(decision.values[1]).id, condition: found },
        ])
    })

    it('keeps the views drawn, each picture a background of the project, which an archive carries and nothing leaves unused', () => {
        const background = (name: string) => required(project.backgrounds.find(candidate => candidate.name === name))

        expect(dungeon.views).toEqual([
            { square: '2,2', facing: 'east', backgroundId: background('cellar-door').id },
            { square: '5,2', facing: 'west', backgroundId: background('shop-stairs').id },
        ])
        expect(viewOf(dungeon, { column: 2, row: 2 }, 'east')).toBe(background('cellar-door').id)
        expect(viewOf(dungeon, { column: 2, row: 2 }, 'north')).toBeNull()
        expect(unusedNames(project, [...chapters, ...scenes]).map(unused => unused.name)).not.toContain('cellar-door')
        const withFile = { ...project, backgrounds: project.backgrounds.map(entry => ({ ...entry, assetId: `file-${entry.name}` })) }

        expect(assetsUsedBy(withFile, chapters)).toContain('file-shop-stairs')
    })

    it('lets a walk read squares by column and row from 1, rock beyond the map', () => {
        const marks = marksByLetter(dungeon)

        expect(dungeonSquare(dungeon, { column: 2, row: 2 }, marks)).toEqual({ kind: 'floor', mark: dungeon.marks[0] })
        expect(dungeonSquare(dungeon, { column: 4, row: 2 }).kind).toBe('door')
        expect(dungeonSquare(dungeon, { column: 6, row: 3 }, marks)).toEqual({ kind: 'door', mark: dungeon.marks[3] })
        expect(dungeonSquare(dungeon, { column: 3, row: 2 })).toEqual({ kind: 'floor', mark: null })
        expect(dungeonSquare(dungeon, { column: 1, row: 1 }).kind).toBe('rock')
        expect(dungeonSquare(dungeon, { column: 0, row: 9 }).kind).toBe('rock')
        expect(squaresMarked(dungeon, 'D')).toEqual([{ column: 4, row: 4 }])
    })

    it('writes the dungeon back as it was read, spaces between squares, sentences in their order', () => {
        expect(exportText(project, chapters, { declareDecisions: true, scenes })).toBe(STORY.join('\n'))
    })

    it('needs Datajack 3.13, and passes the check of a project read back', () => {
        expect(playerFormatVersion(project, [...chapters, ...scenes])).toBe('3.13')
        expect(checkProjectDocument(JSON.parse(JSON.stringify(project)), 'project')).toEqual(project)
    })

    it('refuses a stored mark that is not an object of the format', () => {
        const broken = { ...project, dungeons: [{ ...dungeon, marks: [{ letter: 3 }] }] }

        expect(() => checkProjectDocument(broken, 'project')).toThrow(/dungeons\[0\]\.marks\[0\]\.letter/)
    })
})

describe('a dungeon in the definitions', () => {
    const { project, chapters, scenes, environment } = projectFrom(STORY.join('\n'))
    const documents = [...chapters, ...scenes]
    const places = { documents, words: englishStoryWords }

    it('is written among the definitions, its decision made by the dungeon alone', () => {
        const text = definitionsText(project, documents)

        expect(text).toContain('[dungeon: Undercroft, map top right]\n# # # # # # #')
        expect(text).not.toContain('[decision: Undercroft')
    })

    it('drawn again, replaces the project’s under its name and keeps its identifier and its decision', () => {
        const text = definitionsText(project, documents).replace('# S . + . R #', '# S . + . . #').replace('[at R: play Rats in the wax, once]\n', '')
        const preview = previewDefinitions(text, project, places, monospaceLayout)

        expect(preview.problems).toEqual([])
        const applied = applyDefinitions(preview, project, environment)

        expect(applied.dungeons).toHaveLength(1)
        expect(undercroftOf(applied)).toMatchObject({ id: undercroftOf(project).id, decisionId: undercroftOf(project).decisionId })
        expect(undercroftOf(applied).rows[1]).toBe('#S.+..#')
    })
})
