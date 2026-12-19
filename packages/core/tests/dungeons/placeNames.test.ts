import { describe, expect, it } from 'vitest'
import {
    applyImport,
    checkProjectDocument,
    checkReferences,
    countingEnvironment,
    createProject,
    exportText,
    importText,
    parseSave,
    placeNameOf,
    previewImport,
    projectIn,
    stateFromSave,
    StoryRuntime,
    toSave,
    type Environment,
    type ProjectDocument,
    type StoredDungeon,
} from '../../src/index'
import { required } from '../../src/shared/required'
import { omit } from '../../src/shared/omit'
import { monospaceLayout } from '../monospaceLayout'
import { storyFromText } from '../runtime/storyFromText'

/**
 * A cellar named for players, its far end a wax store from W on, and the corridor back to the cellar from C on.
 *
 *   column 1 2 3 4 5 6
 *   row 2  # S . C W #
 */
const CELLAR = [
    '[dungeon: Cellar, named The old cellar]',
    '# # # # # #',
    '# S . C W #',
    '# # # # # #',
    '[end]',
    '[at W: named The wax store]',
    '[at C: named The old cellar]',
    '# Down',
    '[walk: Cellar from S facing east]',
]

const importLines = (lines: readonly string[]) => importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

/** Each problem about reading a dungeon or a mark, as `line code subject`. */
const problemsOf = (lines: readonly string[]) => {
    const result = importLines(lines)
    const readingCodes: readonly string[] = ['invalidDungeonPhrase', 'invalidMark', 'placeNameTooLong']

    return [...result.problems, ...checkReferences(result)]
        .filter(problem => readingCodes.includes(problem.code))
        .map(problem => `${String(problem.line)} ${problem.code} ${problem.subject ?? ''}`.trim())
}

/** A text imported in a language into a project, as the editor's import does, definitions alone. */
function importIn(lines: readonly string[], project: ProjectDocument, language: string, environment: Environment): ProjectDocument {
    const preview = previewImport(lines.join('\n'), project, monospaceLayout, { language })

    expect(preview.problems.filter(problem => problem.severity === 'error')).toEqual([])
    return applyImport(preview, project, [], { type: 'newChapters' }, { fileName: null }, environment).project
}

const cellarOf = (project: ProjectDocument): StoredDungeon => required(project.dungeons?.[0])

function walking(): StoryRuntime {
    const runtime = new StoryRuntime(storyFromText(CELLAR))

    runtime.start(0)
    return runtime
}

const areaOf = (runtime: StoryRuntime) => {
    const step = runtime.snapshot.step

    return step.type === 'walk' ? runtime.snapshot.dungeons?.[step.dungeon.id]?.area : undefined
}

describe('reading place names', () => {
    it('reads a dungeon’s name for players and a mark naming the place from its square on', () => {
        const dungeon = required(importLines(CELLAR).dungeons?.[0])

        expect(dungeon.named).toBe('The old cellar')
        expect(dungeon.marks.map(mark => [mark.letter, mark.named])).toEqual([['W', 'The wax store'], ['C', 'The old cellar']])
        expect(problemsOf(CELLAR)).toEqual([])
    })

    it('reports a name given twice, and warns of a name too long to show whole', () => {
        const long = 'The long and winding cellar under the chandler’s shop'

        expect(problemsOf(['[dungeon: Cellar, named One, named Two]', '# S #', '[end]'])).toEqual(['1 invalidDungeonPhrase named Two'])
        expect(problemsOf([`[dungeon: Cellar, named ${long}]`, '# S W #', '[end]', `[at W: named ${long}]`]))
            .toEqual([`1 placeNameTooLong ${long}`, `4 placeNameTooLong ${long}`])
    })
})

describe('place names in several languages', () => {
    const environment = countingEnvironment()
    const english = importIn(CELLAR, createProject({ name: 'Cellar', locale: 'en' }, environment), 'en', environment)
    const french = [
        '[import: story fr]',
        '[dungeon: Cellar, named La vieille cave]',
        ...CELLAR.slice(1, 5),
        '[at W: named Le cellier]',
        '[at C: named La vieille cave]',
    ]
    const both = importIn(french, english, 'fr', environment)

    it('keeps each language’s names, the dungeon keeping its identifier', () => {
        const cellar = cellarOf(both)

        expect(cellar.id).toBe(cellarOf(english).id)
        expect(cellar.named).toEqual({ en: 'The old cellar', fr: 'La vieille cave' })
        expect(cellar.marks[0]?.named).toEqual({ en: 'The wax store', fr: 'Le cellier' })
        expect(checkProjectDocument(JSON.parse(JSON.stringify(both)), 'project')).toEqual(both)
    })

    it('reads the name in the language played, else in the first language, else the dungeon’s own', () => {
        const cellar = cellarOf(both)

        expect(placeNameOf(cellar, undefined, projectIn(both, 'fr'))).toBe('La vieille cave')
        expect(placeNameOf(cellar, 'W', projectIn(both, 'fr'))).toBe('Le cellier')
        expect(placeNameOf(cellar, 'W', projectIn(both, 'de'))).toBe('The wax store')
        expect(placeNameOf(cellar, 'S', both)).toBe('The old cellar')
        expect(placeNameOf({ ...omit(cellar, 'named'), marks: [] }, 'W', both)).toBe('Cellar')
    })

    it('writes the names back in the language of the text, a text without one taking that language’s out', () => {
        const inFrench = exportText(both, [], { declareDecisions: true, language: 'fr' })

        expect(inFrench).toContain('[dungeon: Cellar, named La vieille cave]')
        expect(inFrench).toContain('[at W: named Le cellier]')
        expect(exportText(both, [], { declareDecisions: true })).toContain('[at W: named The wax store]')
        const unnamed = importIn(['[import: story fr]', '[dungeon: Cellar]', ...CELLAR.slice(1, 5)], both, 'fr', environment)

        expect(cellarOf(unnamed).named).toEqual({ en: 'The old cellar' })
    })
})

describe('the place a walk is in', () => {
    it('is named by the square stepped onto, and stays so from there on', () => {
        const runtime = walking()

        expect(areaOf(runtime)).toBeUndefined()
        runtime.walk('forward')
        runtime.walk('forward')
        runtime.walk('forward')
        expect(areaOf(runtime)).toBe('W')
        runtime.walk('back')
        expect(areaOf(runtime)).toBe('C')
        runtime.walk('back')
        expect(areaOf(runtime)).toBe('C')
    })

    it('is kept by a save, and a save naming no mark letter is refused', () => {
        const story = storyFromText(CELLAR)
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        ;['forward', 'forward', 'forward'].forEach(() => runtime.walk('forward'))
        const save = required(parseSave(JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-19T10:00:00.000Z')))))

        expect(save.dungeons?.Cellar).toMatchObject({ square: '5,2', area: 'W' })
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, save, () => 0))
        expect(areaOf(resumed)).toBe('W')
        expect(parseSave({ ...save, dungeons: { Cellar: { square: '5,2', facing: 'east', seen: '', area: 'wax' } } })).toBeNull()
    })
})
