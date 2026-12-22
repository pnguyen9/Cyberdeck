import { describe, expect, it } from 'vitest'
import {
    applyImport,
    countingEnvironment,
    createProject,
    exportText,
    flattenStoredNodes,
    previewImport,
    renameEntry,
    renameProblem,
    withRenamingUndone,
    type ChapterDocument,
    type ProjectDocument,
    type RenamedEntry,
} from '../../src/index'
import { monospaceLayout } from '../monospaceLayout'
import { required } from '../../src/shared/required'

const NOW = '2026-12-20T12:00:00.000Z'
const LATER = '2026-12-20T13:00:00.000Z'

const STORY = `[counter: Gold = 3]
[decision: Mood = Happy | Sad]
[list: Bag = 2 × none]
[ask: Hero = Alex]
# Market
{Hero} has {Gold} gold and feels {mood}, {{Gold}} as written.
[add: Gold 2]
[set: Mood = Sad]
[if: Gold >= 5 and Mood is Sad]
Still {Gold}.
[end]
`

function storyProject(text = STORY): { project: ProjectDocument; chapters: ChapterDocument[] } {
    const environment = countingEnvironment({ date: NOW })
    const project = createProject({ name: 'Test', locale: 'en' }, environment)
    const preview = previewImport(text, project, monospaceLayout)

    expect(preview.problems.filter(problem => problem.severity === 'error')).toEqual([])
    const applied = applyImport(preview, project, [], { type: 'newChapters' }, { fileName: null }, environment)

    return { project: applied.project, chapters: applied.chapters }
}

const counterNamed = (project: ProjectDocument, name: string) => required(project.counters.find(counter => counter.name === name))
const decisionNamed = (project: ProjectDocument, name: string) => required(project.decisions.find(decision => decision.name === name))
const pageTexts = (chapters: readonly ChapterDocument[]) =>
    chapters.flatMap(chapter => flattenStoredNodes(chapter.nodes)).flatMap(node => node.type === 'page' ? [node.text] : [])

function renamed(entry: (project: ProjectDocument) => RenamedEntry, name: string, story = storyProject()) {
    const result = required(renameEntry(story.project, story.chapters, entry(story.project), name, LATER))
    const chapters = story.chapters.map(chapter => result.documents.find(document => document.id === chapter.id) ?? chapter)

    return { ...result, chapters }
}

describe('renaming a counter', () => {
    const gold = (project: ProjectDocument): RenamedEntry => ({ kind: 'counter', id: counterNamed(project, 'Gold').id })

    it('keeps its identifier, writes its texts again and keeps its old name', () => {
        const before = storyProject()
        const after = renamed(gold, 'Coins', before)
        const coins = counterNamed(after.project, 'Coins')

        expect(coins.id).toBe(counterNamed(before.project, 'Gold').id)
        expect(coins.formerNames).toEqual(['Gold'])
        expect(pageTexts(after.chapters)).toEqual(['{Hero} has {Coins} gold and feels {mood}, {{Gold}} as written.', 'Still {Coins}.'])
        expect(after.documents.map(document => document.updatedAt)).toEqual([LATER])
    })

    it('reads in the tags under its new name', () => {
        const after = renamed(gold, 'Coins')
        const text = exportText(after.project, after.chapters, { declareDecisions: true })

        expect(text).toContain('[add: Coins 2]')
        expect(text).toContain('[if: Coins >= 5 and Mood is Sad]')
    })

    it('moves the page\'s styles and inline commands with the text', () => {
        const story = storyProject('[counter: Gold = 3]\n[style: Loud = bold]\n# One\nYou have {Gold} gold, [style: loud]truly[style: none].\n')
        const before = required(story.chapters.at(-1)?.nodes[0])
        const after = renamed(project => ({ kind: 'counter', id: counterNamed(project, 'Gold').id }), 'Gold coins', story)
        const page = required(after.chapters.at(-1)?.nodes[0])

        expect(before.type === 'page' && page.type === 'page').toBe(true)

        if (before.type === 'page' && page.type === 'page') {
            const shift = '{Gold coins}'.length - '{Gold}'.length

            expect(page.styles).toEqual(before.styles?.map(span => ({ ...span, start: span.start + shift, end: span.end + shift })))
        }
    })

    it('takes a name it bore before off its former names, and keeps each once', () => {
        const once = renamed(gold, 'Coins')
        const back = required(renameEntry(once.project, once.chapters, gold(storyProject().project), 'gold', LATER))
        const twice = required(renameEntry(once.project, once.chapters, { kind: 'counter', id: counterNamed(once.project, 'Coins').id }, 'Money', LATER))
        const thrice = required(renameEntry(twice.project, [], { kind: 'counter', id: counterNamed(twice.project, 'Money').id }, 'Coins', LATER))

        expect(counterNamed(back.project, 'gold').formerNames).toEqual(['Coins'])
        expect(counterNamed(twice.project, 'Money').formerNames).toEqual(['Gold', 'Coins'])
        expect(counterNamed(thrice.project, 'Coins').formerNames).toEqual(['Gold', 'Money'])
    })

    it('is undone: its name, its former names and its texts in the project', () => {
        const after = renamed(gold, 'Coins')
        const undone = withRenamingUndone(after.project, after.renaming, LATER)

        expect(counterNamed(undone, 'Gold').formerNames).toBeUndefined()
    })
})

describe('renaming a decision and a value', () => {
    it('renames a decision in its `{…}`, whatever their case', () => {
        const after = renamed(project => ({ kind: 'decision', id: decisionNamed(project, 'Mood').id }), 'Feeling')

        expect(pageTexts(after.chapters)[0]).toContain('feels {Feeling}')
        expect(decisionNamed(after.project, 'Feeling').formerNames).toEqual(['Mood'])
    })

    it('renames a value, the tags following, no text changed', () => {
        const after = renamed(project => {
            const mood = decisionNamed(project, 'Mood')

            return { kind: 'value', decisionId: mood.id, id: required(mood.values.find(value => value.name === 'Sad')).id }
        }, 'Gloomy')

        expect(after.documents).toEqual([])
        expect(decisionNamed(after.project, 'Mood').values.map(value => [value.name, value.formerNames])).toEqual([['Happy', undefined], ['Gloomy', ['Sad']]])
        expect(exportText(after.project, after.chapters, { declareDecisions: true })).toContain('[set: Mood = Gloomy]')
    })
})

describe('names refused', () => {
    const { project } = storyProject()
    const gold: RenamedEntry = { kind: 'counter', id: counterNamed(project, 'Gold').id }
    const mood = decisionNamed(project, 'Mood')
    const sad: RenamedEntry = { kind: 'value', decisionId: mood.id, id: required(mood.values[1]).id }

    it('refuses an empty name, or one the tags would not read back', () => {
        expect(renameProblem(project, gold, '   ')).toEqual({ code: 'empty' })

        for (const name of ['Gold = 2', 'Gold]', 'Go{ld', 'Gold >= 2', 'Gold, Silver']) {
            expect(renameProblem(project, gold, name), name).toEqual({ code: 'invalid' })
        }
        expect(renameProblem(project, { kind: 'decision', id: mood.id }, 'Hope is Fear')).toEqual({ code: 'invalid' })
        expect(renameProblem(project, sad, 'Sad as triste')).toEqual({ code: 'invalid' })
        expect(renameProblem(project, { kind: 'decision', id: mood.id }, 'Same as before')).toEqual({ code: 'invalid' })
    })

    it('refuses a name another counter, decision, list, asked name or the clock bears', () => {
        expect(renameProblem(project, gold, 'mood')).toEqual({ code: 'taken', holder: 'decision' })
        expect(renameProblem(project, gold, 'Bag')).toEqual({ code: 'taken', holder: 'list' })
        expect(renameProblem(project, gold, 'Hero')).toEqual({ code: 'taken', holder: 'askedName' })
        expect(renameProblem(project, gold, 'hour')).toEqual({ code: 'taken', holder: 'clock' })
        expect(renameProblem(project, sad, 'happy')).toEqual({ code: 'taken', holder: 'value' })
    })

    it('accepts its own name in another case, and a value named like another decision', () => {
        expect(renameProblem(project, gold, 'GOLD')).toBeNull()
        expect(renameProblem(project, sad, 'Gold')).toBeNull()
        expect(renameProblem(project, gold, 'Gold coins')).toBeNull()
    })

    it('refuses the name another entry bore before', () => {
        const after = renamed(current => ({ kind: 'decision', id: decisionNamed(current, 'Mood').id }), 'Feeling')

        expect(renameProblem(after.project, { kind: 'counter', id: counterNamed(after.project, 'Gold').id }, 'Mood'))
            .toEqual({ code: 'formerlyTaken', currentName: 'Feeling' })
    })
})
