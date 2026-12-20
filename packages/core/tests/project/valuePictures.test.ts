import { describe, expect, it } from 'vitest'
import { applyImport, countingEnvironment, createProject, picturesNamedByValue, previewImport, type ProjectDocument } from '../../src/index'
import { monospaceLayout } from '../monospaceLayout'
import { required } from '../../src/shared/required'

const STORY = `[decision: Foe = rat | moth]
[decision: Visit = Well | Inn]
[list: Board = 2 × none]
# Fight
[set: Foe = rat]
[enter: foe attack-{Foe}-left]
[bg: lair-{Foe}]
[foes: add {Foe}]
[add: Board = {Foe}]
[choice: Cell grid 2 × 1 from Board with tile]
> Pick a cell
[choice: Visit as a street of shopfront]
> The well = Well
> The inn = Inn
[decision: Aim = Bat A | Plain]
[foes: Bat, Bat]
[set: Aim = Bat A]
[shake: on {Aim}]
It strikes.
`

function storyProject() {
    const environment = countingEnvironment({ date: '2026-12-20T12:00:00.000Z' })
    const project = createProject({ name: 'Test', locale: 'en' }, environment)
    const preview = previewImport(STORY, project, monospaceLayout)

    expect(preview.problems.filter(problem => problem.severity === 'error')).toEqual([])
    const applied = applyImport(preview, project, [], { type: 'newChapters' }, { fileName: null }, environment)

    return { project: applied.project, chapters: applied.chapters }
}

const valueOf = (project: ProjectDocument, decision: string, value: string) => {
    const found = required(project.decisions.find(candidate => candidate.name === decision))

    return [found.id, required(found.values.find(candidate => candidate.name === value)).id] as const
}

describe('the pictures named after a decision’s value', () => {
    it('lists those a tag, a foe brought in and a grid’s tile find by the value’s name, each once', () => {
        const { project, chapters } = storyProject()

        expect(picturesNamedByValue(project, chapters, ...valueOf(project, 'Foe', 'moth'))).toEqual([
            { kind: 'expression', character: 'foe', name: 'attack-moth-left' },
            { kind: 'background', name: 'lair-moth' },
            { kind: 'character', name: 'moth' },
            { kind: 'expression', character: 'tile', name: 'moth' },
        ])
    })

    it('lists a street’s building, and the card a value names where a tag strikes it', () => {
        const { project, chapters } = storyProject()

        expect(picturesNamedByValue(project, chapters, ...valueOf(project, 'Visit', 'Inn')))
            .toEqual([{ kind: 'expression', character: 'shopfront', name: 'Inn' }])
        expect(picturesNamedByValue(project, chapters, ...valueOf(project, 'Aim', 'Bat A'))).toEqual([{ kind: 'character', name: 'Bat A' }])
    })

    it('lists nothing for a value naming no picture', () => {
        const { project, chapters } = storyProject()

        expect(picturesNamedByValue(project, chapters, ...valueOf(project, 'Aim', 'Plain'))).toEqual([])
    })
})
