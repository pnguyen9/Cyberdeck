import { describe, expect, it } from 'vitest'
import {
    checkProjectDocument,
    countingEnvironment,
    createProject,
    importText,
    StoryRuntime,
    stateFromSave,
    storeImport,
    toSave,
    type ProjectDocument,
    type SaveData,
} from '../../src/index'
import type { PlayableStory } from '../../src/runtime/playableStory'
import { monospaceLayout } from '../monospaceLayout'
import { storyFromText } from './storyFromText'
import { required } from '../../src/shared/required'

const STORY = [
    '[counter: Max HP = 30]',
    '[decision: Next weapon = Stick | Big sword]',
    '[list: Bag = 2 × none]',
    '[ask: Hero = Alex]',
    'The start.',
    '[set: Next weapon = Big sword]',
    '[add: Max HP 12]',
    '[set: Bag 1 = rope]',
    'The middle.',
    'The end.',
]

/** The story as it is after its author renamed its values: each keeping the name it had before. */
function renamedStory(): PlayableStory {
    const story = storyFromText(STORY)
    const { project } = story

    return {
        ...story,
        project: {
            ...project,
            counters: project.counters.map(counter => ({ ...counter, formerNames: ['MaxHP'] })),
            decisions: project.decisions.map(decision => ({
                ...decision,
                formerNames: ['NextWeapon'],
                values: decision.values.map(value => value.name === 'Big sword' ? { ...value, formerNames: ['Sword'] } : value),
            })),
            lists: (project.lists ?? []).map(list => ({ ...list, formerNames: ['Backpack'] })),
            askedNames: project.askedNames.map(asked => ({ ...asked, formerNames: ['Name'] })),
        },
    }
}

/** A save made on the middle page, before the renaming: every value under its earlier name. */
function saveBeforeRenaming(story: PlayableStory): SaveData {
    const runtime = new StoryRuntime(story)

    runtime.start(0)

    for (let step = runtime.snapshot.step; !(step.type === 'page' && step.page.text === 'The middle.'); step = runtime.snapshot.step) {
        if (step.type === 'ask') {
            runtime.answer('Robin')
        } else {
            runtime.next()
        }
    }
    const save = toSave(story, runtime.exportState(), '2026-12-20T10:00:00.000Z')

    return {
        ...save,
        decisions: { NextWeapon: ['Sword'] },
        counters: { MaxHP: 42 },
        lists: { Backpack: ['rope', 'none'] },
        names: { Name: 'Robin' },
    }
}

describe('a save made before values were renamed', () => {
    it('finds each value by the name it had, through the names the story keeps', () => {
        const story = renamedStory()
        const state = stateFromSave(story, saveBeforeRenaming(story), () => 0)
        const { project } = story

        expect(state.counters).toEqual({ [required(project.counters[0]).id]: 42 })
        const decision = required(project.decisions[0])

        expect(state.decisions).toEqual({ [decision.id]: [required(decision.values[1]).id] })
        expect(state.lists).toEqual({ [required(project.lists?.[0]).id]: ['rope', 'none'] })
        expect(state.names).toEqual({ [required(project.askedNames[0]).id]: 'Robin' })
    })

    it('loses them in a story without former names', () => {
        const story = storyFromText(STORY)
        const state = stateFromSave(story, saveBeforeRenaming(renamedStory()), () => 0)

        expect([state.counters, state.decisions, state.lists, state.names]).toEqual([{}, {}, {}, {}])
    })

    it('gives a value to the entry bearing its name now, before one that bore it once', () => {
        const story = renamedStory()
        const { project } = story
        const withNamesakes: PlayableStory = {
            ...story,
            project: { ...project, counters: [...project.counters, { id: 'today', name: 'MaxHP', initial: 0 }] },
        }
        const state = stateFromSave(withNamesakes, { ...saveBeforeRenaming(story), counters: { MaxHP: 5 } }, () => 0)

        expect(state.counters).toEqual({ today: 5 })
    })
})

describe('former names', () => {
    it('are read back with the project, and kept when a text declares the entry again', () => {
        const project: ProjectDocument = renamedStory().project
        const checked = checkProjectDocument(JSON.parse(JSON.stringify(project)), 'project')

        expect(checked.counters.map(counter => counter.formerNames)).toEqual([['MaxHP']])
        expect(checked.decisions[0]?.values.map(value => value.formerNames)).toEqual([undefined, ['Sword']])
        expect(checked.lists?.map(list => list.formerNames)).toEqual([['Backpack']])
        expect(checked.askedNames.map(asked => asked.formerNames)).toEqual([['Name']])

        const environment = countingEnvironment()
        const again = importText(STORY.slice(0, 3).join('\n'), { layout: monospaceLayout, locale: 'en' })
        const stored = storeImport(again, { ...createProject({ name: 'Test', locale: 'en' }, environment), ...project }, { fileName: null }, environment)

        expect(stored.project.counters.map(counter => counter.formerNames)).toEqual([['MaxHP']])
        expect(stored.project.decisions.map(decision => decision.formerNames)).toEqual([['NextWeapon']])
        expect(stored.project.decisions[0]?.values.map(value => value.formerNames)).toEqual([undefined, ['Sword']])
        expect(stored.project.lists?.map(list => list.formerNames)).toEqual([['Backpack']])
    })
})
