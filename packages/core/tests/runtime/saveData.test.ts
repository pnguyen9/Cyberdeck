import { describe, expect, it } from 'vitest'
import type { SaveData } from '../../src/saves/saveData'
import { stateFromSave, toSave } from '../../src/saves/saveData'
import { parseSave } from '../../src/saves/parseSave'
import { StoryRuntime } from '../../src/runtime/storyRuntime'
import { storyFromText } from './storyFromText'
import { required } from '../../src/shared/required'

const STORY = [
    '# The Letter',
    '[bg: classroom] [music: calm]',
    '[enter: marie left smile]',
    '[decision multi: Clues = Letter | Key]',
    '[set: Clues = Letter]',
    '— Marie: Did you choose?',
    '[choice: Answer]',
    '> Tell the truth. = Truth',
    '> Lie. = Lie',
    '— Marie: I see.',
]

function playedToSecondPage() {
    const story = storyFromText(STORY)
    const runtime = new StoryRuntime(story)

    runtime.start(0)
    runtime.next()
    const step = runtime.snapshot.step

    if (step.type !== 'choice') {
        throw new Error('Expected the choice')
    }
    runtime.choose(required(step.choice.options[0]).id)
    return { story, runtime }
}

describe('toSave', () => {
    it('writes a readable save: names rather than identifiers wherever a person might look', () => {
        const { story, runtime } = playedToSecondPage()
        const save = toSave(story, runtime.exportState(), '2026-10-26T12:00:00.000Z')

        expect(save).toMatchObject({
            saveFormat: 1,
            game: { id: story.project.id, name: 'Test' },
            savedAt: '2026-10-26T12:00:00.000Z',
            chapter: 'The Letter',
            excerpt: 'I see.',
            decisions: { Clues: ['Letter'], Answer: ['Truth'] },
            stage: { background: 'classroom', music: 'calm', characters: [{ name: 'Marie', expression: 'smile', x: 25, facing: null }] },
            choices: [{ decision: 'Answer', option: 'Tell the truth.' }],
        })
    })
})

describe('saves of music', () => {
    it('keep the music in a loop, and nothing of a track played once', () => {
        const story = storyFromText(['[music: calm]', 'Quiet.', '[music: fanfare, once]', 'Won!'])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        expect(toSave(story, runtime.exportState(), '2026-12-19T12:00:00.000Z').stage.music).toBe('calm')
        runtime.next()
        const save = toSave(story, runtime.exportState(), '2026-12-19T12:00:00.000Z')

        expect(save.stage.music).toBeNull()
        expect(stateFromSave(story, save, () => 0).stage.musicId).toBeNull()
    })
})

describe('saves of screen effects and scenes', () => {
    it('keep the screen faded out, the tint and the illustration, through a save', () => {
        const story = storyFromText(['[tint: night] [illustration: Kiss]', 'Dark streets.', '[fade out: white]', 'Blinding.'])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        runtime.next()
        const save = JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-10-27T12:00:00.000Z')))

        expect(save.stage).toMatchObject({ cover: 'white', tint: 'night', illustration: 'Kiss' })
        expect(parseSave(save)).not.toBeNull()
        const restored = new StoryRuntime(story)

        restored.restoreState(stateFromSave(story, save, () => 0))
        expect([restored.snapshot.stage.cover, restored.snapshot.stage.tint, restored.snapshot.stage.illustrationId]).toEqual([
            'white',
            'night',
            required(story.project.illustrations[0]).id,
        ])
        expect(parseSave({ ...save, stage: { ...save.stage, tint: 'purple' } })).toBeNull()
    })

    it('keep the pages already on a screen of full-screen text, and where the screen ends', () => {
        const story = storyFromText(['[text: full]', 'P1.', 'P2.', 'P3.', 'P4.', 'P5.', 'P6.'])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        runtime.next()
        runtime.next()
        const save = JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-10-27T12:00:00.000Z')))

        expect(parseSave(save)).not.toBeNull()
        const restored = new StoryRuntime(story)

        restored.restoreState(stateFromSave(story, save, () => 0))
        const screen = () => restored.screenfulPages().map(page => page.text)

        expect(screen()).toEqual(['P1.', 'P2.', 'P3.'])
        restored.next()
        restored.next()
        expect(screen()).toEqual(['P1.', 'P2.', 'P3.', 'P4.', 'P5.'])
        restored.next()
        expect(screen()).toEqual(['P6.'])
        expect(parseSave({ ...save, stage: { ...save.stage, screen: [1] } })).toBeNull()
    })

    it('keep the choices made inside a scene', () => {
        const story = storyFromText(['[play: Question]', 'After.', '# Scene: Question', '[choice: Answer]', '> Yes', '> No'])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        const step = runtime.snapshot.step

        runtime.choose(step.type === 'choice' ? required(step.choice.options[1]).id : '')
        expect(toSave(story, runtime.exportState(), '2026-10-27T12:00:00.000Z').choices).toMatchObject([{ decision: 'Answer', option: 'No' }])
    })
})

describe('stateFromSave', () => {
    it('restores what was saved, through the names', () => {
        const { story, runtime } = playedToSecondPage()
        const save = toSave(story, runtime.exportState(), '2026-10-26T12:00:00.000Z')

        const restored = new StoryRuntime(story)

        expect(restored.restoreState(stateFromSave(story, save, () => 0))).toBe('exact')
        expect(restored.snapshot.decisions).toEqual(runtime.snapshot.decisions)
        expect(restored.snapshot.stage).toEqual(runtime.snapshot.stage)
    })

    it('accepts a save edited by hand, and ignores names the story does not have', () => {
        const { story, runtime } = playedToSecondPage()
        const save = toSave(story, runtime.exportState(), '2026-10-26T12:00:00.000Z')
        const edited = {
            ...save,
            decisions: { clues: ['letter', 'KEY'], Answer: ['Lie'], Weather: ['Rain'] },
            stage: { ...save.stage, characters: [...save.stage.characters, { name: 'Nobody', expression: 'sad', x: 75, facing: null }] },
        }

        const state = stateFromSave(story, edited, () => 0)
        const clues = required(story.project.decisions.find(decision => decision.name === 'Clues'))
        const answer = required(story.project.decisions.find(decision => decision.name === 'Answer'))

        expect(state.decisions).toEqual({
            [clues.id]: clues.values.map(value => value.id),
            [answer.id]: [required(answer.values.find(value => value.name === 'Lie')).id],
        })
        expect(state.stage.characters).toHaveLength(1)
    })
})

describe('parseSave', () => {
    it('accepts what toSave writes, once through JSON', () => {
        const { story, runtime } = playedToSecondPage()
        const save = toSave(story, runtime.exportState(), '2026-10-26T12:00:00.000Z')

        expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual(save)
    })

    it('refuses anything else: saves are files players can edit and share', () => {
        const { story, runtime } = playedToSecondPage()
        const save = toSave(story, runtime.exportState(), '2026-10-26T12:00:00.000Z')

        expect(parseSave(null)).toBeNull()
        expect(parseSave('save')).toBeNull()
        expect(parseSave({ ...save, saveFormat: 2 })).toBeNull()
        expect(parseSave({ ...save, decisions: { Clues: 'Letter' } })).toBeNull()
        expect(parseSave({ ...save, page: { chapterId: 1 } })).toBeNull()
        expect(
            parseSave({ ...save, stage: { ...save.stage, characters: [{ name: 'Marie', expression: 'smile', x: 'upstairs', facing: null }] } }),
        ).toBeNull()
        expect(
            parseSave({ ...save, stage: { ...save.stage, characters: [{ name: 'Marie', expression: 'smile', x: 250, facing: null }] } }),
        ).toBeNull()
        expect(parseSave({ ...save, excerpt: '<img src=x onerror=alert(1)>' })).not.toBeNull()
    })
})

/** A save holding every field a save may hold, each valid. */
const FULL_SAVE: SaveData = {
    saveFormat: 1,
    game: { id: 'letter', name: 'The Letter' },
    savedAt: '2026-10-26T12:00:00.000Z',
    chapter: 'One',
    excerpt: 'Did you choose?',
    page: { chapterId: 'one', nodeId: 'page', playedFrom: ['play'] },
    decisions: { Clues: ['Letter', 'Key'] },
    counters: { Money: -12.5 },
    names: { Hero: 'Ada' },
    lists: { Bag: ['Key'] },
    seed: 7,
    picture: 'data:image/jpeg;base64,AAAA',
    language: 'fr-CA',
    arrivedBy: { pointKey: 'point', optionId: 'option' },
    stage: {
        background: 'classroom',
        music: null,
        characters: [{ name: 'Marie', expression: 'smile', x: 0, facing: 'left', depth: 'near' }],
        cover: 'black',
        tint: 'night',
        continued: 'To be continued',
        game: 'untilEnding',
        locked: 'always',
        text: 'full',
        screen: ['page'],
        illustration: 'map',
        gauges: [
            { counter: 'Money', of: 100, place: 'top left', color: 'red', numbers: true, label: 'Cash' },
            { counter: 'Money', of: { counter: 'Savings' }, place: 'bottom right' },
        ],
    },
    choices: [{ choiceId: 'choice', optionId: 'option', decision: 'Answer', option: 'Lie.' }],
}

type SaveChange = (save: Record<string, any>) => void // eslint-disable-line @typescript-eslint/no-explicit-any -- saves edited by hand hold anything

function changed(change: SaveChange): unknown {
    const save = JSON.parse(JSON.stringify(FULL_SAVE)) as Record<string, unknown>

    change(save)
    return save
}

describe('parseSave, field by field', () => {
    it('accepts a save holding every field', () => {
        expect(parseSave(changed(() => undefined))).toEqual(FULL_SAVE)
    })

    it.each<[string, SaveChange]>([
        ['no page, at the end of the story', (save) => { save.page = null }],
        ['no chapter', (save) => { save.chapter = null }],
        ['the optional fields left out', (save) => {
            for (const field of ['counters', 'names', 'lists', 'seed', 'picture', 'language', 'arrivedBy']) {
                Reflect.deleteProperty(save, field)
            }
            delete save.page.playedFrom

            for (const field of ['cover', 'tint', 'continued', 'game', 'locked', 'text', 'screen', 'illustration', 'gauges']) {
                Reflect.deleteProperty(save.stage, field)
            }
            delete save.stage.characters[0].depth
        }],
        ['a character facing nowhere, far, at the right edge', (save) => {
            save.stage.characters[0] = { name: 'Marie', expression: 'smile', x: 100, facing: null, depth: 'far' }
        }],
        ['a white cover and a sepia tint', (save) => {
            save.stage.cover = 'white'
            save.stage.tint = 'sepia'
        }],
        ['a grey tint', (save) => { save.stage.tint = 'grey' }],
        ['a language of three letters', (save) => { save.language = 'ast' }],
        ['a seed of zero', (save) => { save.seed = 0 }],
        ['a list of ten thousand items', (save) => { save.lists.Bag = Array.from({ length: 10_000 }, () => 'Key') }],
        ['a screen of the most pages', (save) => { save.stage.screen = ['one', 'two', 'three', 'four', 'five'] }],
    ])('accepts %s', (_description, change) => {
        expect(parseSave(changed(change))).not.toBeNull()
    })

    it.each<[string, SaveChange]>([
        ['an array', (save) => { save.saveFormat = [] }],
        ['another format', (save) => { save.saveFormat = 2 }],
        ['no game', (save) => { save.game = 'letter' }],
        ['a game without identifier', (save) => { save.game.id = 1 }],
        ['a game without name', (save) => { delete save.game.name }],
        ['no date', (save) => { save.savedAt = 1 }],
        ['a chapter that is no text', (save) => { save.chapter = 1 }],
        ['no excerpt', (save) => { delete save.excerpt }],
        ['a page that is no object', (save) => { save.page = 'page' }],
        ['a page without chapter', (save) => { save.page.chapterId = 1 }],
        ['a page without node', (save) => { delete save.page.nodeId }],
        ['plays that are no list', (save) => { save.page.playedFrom = 'play' }],
        ['a play that is no text', (save) => { save.page.playedFrom = [1] }],
        ['decisions that are no object', (save) => { save.decisions = [] }],
        ['a decision holding no list', (save) => { save.decisions.Clues = 'Letter' }],
        ['a decision holding no text', (save) => { save.decisions.Clues = [1] }],
        ['counters that are no object', (save) => { save.counters = 1 }],
        ['a counter that is no number', (save) => { save.counters.Money = '12' }],
        ['a counter too large', (save) => { save.counters.Money = 1e15 }],
        ['a counter too small', (save) => { save.counters.Money = -1e15 }],
        ['names that are no object', (save) => { save.names = 'Ada' }],
        ['a name that is no text', (save) => { save.names.Hero = 1 }],
        ['lists that are no object', (save) => { save.lists = ['Key'] }],
        ['a list that is no list', (save) => { save.lists.Bag = 'Key' }],
        ['a list too long', (save) => { save.lists.Bag = Array.from({ length: 10_001 }, () => 'Key') }],
        ['a list item that is no text', (save) => { save.lists.Bag = [1] }],
        ['a seed that is no whole number', (save) => { save.seed = 1.5 }],
        ['a negative seed', (save) => { save.seed = -1 }],
        ['a seed too large', (save) => { save.seed = 2 ** 53 }],
        ['an arrival that is no object', (save) => { save.arrivedBy = 'point' }],
        ['an arrival without point', (save) => { delete save.arrivedBy.pointKey }],
        ['an arrival without option', (save) => { save.arrivedBy.optionId = 1 }],
        ['a language that is no text', (save) => { save.language = 1 }],
        ['a language that is no tag', (save) => { save.language = 'french' }],
        ['a picture that is no text', (save) => { save.picture = 1 }],
        ['a picture too large', (save) => { save.picture = `data:image/jpeg;base64,${'A'.repeat(200_000)}` }],
        ['a picture that is no JPEG', (save) => { save.picture = 'data:image/png;base64,AAAA' }],
        ['no stage', (save) => { save.stage = null }],
        ['a background that is no text', (save) => { save.stage.background = 1 }],
        ['music that is no text', (save) => { delete save.stage.music }],
        ['another cover', (save) => { save.stage.cover = 'red' }],
        ['another tint', (save) => { save.stage.tint = 'purple' }],
        ['a continuation that is no text', (save) => { save.stage.continued = 1 }],
        ['another game mode', (save) => { save.stage.game = 'never' }],
        ['another lock', (save) => { save.stage.locked = true }],
        ['another text mode', (save) => { save.stage.text = 'box' }],
        ['a screen that is no list', (save) => { save.stage.screen = 'page' }],
        ['a screen too long', (save) => { save.stage.screen = ['one', 'two', 'three', 'four', 'five', 'six'] }],
        ['a screen page that is no text', (save) => { save.stage.screen = [1] }],
        ['an illustration that is no text', (save) => { save.stage.illustration = null }],
        ['gauges that are no list', (save) => { save.stage.gauges = {} }],
        ['too many gauges', (save) => { save.stage.gauges = Array.from({ length: 101 }, () => save.stage.gauges[1]) }],
        ['a gauge that is no object', (save) => { save.stage.gauges[0] = 'Money' }],
        ['a gauge without counter', (save) => { delete save.stage.gauges[0].counter }],
        ['a gauge out of nothing', (save) => { delete save.stage.gauges[0].of }],
        ['a gauge out of a counter without name', (save) => { save.stage.gauges[1].of = {} }],
        ['a gauge in another place', (save) => { save.stage.gauges[0].place = 'middle' }],
        ['a gauge of another color', (save) => { save.stage.gauges[0].color = 'plaid' }],
        ['a gauge whose numbers are not true', (save) => { save.stage.gauges[0].numbers = false }],
        ['a gauge label that is no text', (save) => { save.stage.gauges[0].label = 1 }],
        ['characters that are no list', (save) => { save.stage.characters = {} }],
        ['a character that is no object', (save) => { save.stage.characters = ['Marie'] }],
        ['a character without name', (save) => { delete save.stage.characters[0].name }],
        ['a character without expression', (save) => { save.stage.characters[0].expression = null }],
        ['a character placed by a word', (save) => { save.stage.characters[0].x = 'left' }],
        ['a character left of the stage', (save) => { save.stage.characters[0].x = -1 }],
        ['a character right of the stage', (save) => { save.stage.characters[0].x = 101 }],
        ['a character facing up', (save) => { save.stage.characters[0].facing = 'up' }],
        ['a character in the middle depth', (save) => { save.stage.characters[0].depth = 'middle' }],
        ['choices that are no list', (save) => { save.choices = {} }],
        ['a choice that is no object', (save) => { save.choices = [null] }],
        ['a choice without identifier', (save) => { delete save.choices[0].choiceId }],
        ['a choice without option identifier', (save) => { save.choices[0].optionId = 1 }],
        ['a choice without decision', (save) => { delete save.choices[0].decision }],
        ['a choice without option text', (save) => { save.choices[0].option = null }],
    ])('refuses %s', (_description, change) => {
        expect(parseSave(changed(change))).toBeNull()
    })
})
