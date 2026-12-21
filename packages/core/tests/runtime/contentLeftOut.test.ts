import { describe, expect, it } from 'vitest'
import { StoryRuntime, type PlayableStory } from '../../src/index'
import { storyFromText } from './storyFromText'

const STORY = [
    '[dungeon: Cellar]',
    '# # # #',
    '# S D #',
    '# # # #',
    '[end]',
    '[at D: way out = Drain]',
    '# One',
    'Before.',
    '[play: Rats]',
    'After the rats.',
    '[walk: Cellar from S facing east]',
    'After the cellar.',
    '# Scene: Rats',
    'Rats!',
]

/** The pages played from the start until the story stops at something else, and that stop. */
function playedThrough(story: PlayableStory): { pages: string[]; stop: unknown } {
    const runtime = new StoryRuntime(story)
    const pages: string[] = []

    runtime.start(0)

    for (let step = runtime.snapshot.step; step.type === 'page'; step = runtime.snapshot.step) {
        pages.push(step.page.text)
        runtime.next()
    }
    return { pages, stop: runtime.snapshot.step.type === 'end' ? runtime.snapshot.step : runtime.snapshot.step.type }
}

describe('a game lacking what its story leads to', () => {
    it('stops without an ending at a scene the project lists but the game lacks', () => {
        const story = storyFromText(STORY)
        const withoutRats = { ...story, chapters: story.chapters.filter(document => document.title !== 'Rats') }

        expect(playedThrough(story)).toEqual({ pages: ['Before.', 'Rats!', 'After the rats.'], stop: 'walk' })
        expect(playedThrough(withoutRats)).toEqual({ pages: ['Before.'], stop: { type: 'end', endingId: null } })
    })

    it('plays nothing for a scene the project does not list', () => {
        const story = storyFromText(STORY)
        const rats = story.chapters.find(document => document.title === 'Rats')
        const removed = { ...story, project: { ...story.project, sceneOrder: [] }, chapters: story.chapters.filter(document => document !== rats) }

        expect(playedThrough(removed).pages).toEqual(['Before.', 'After the rats.'])
    })

    it('stops without an ending at a walk of a dungeon the game lacks', () => {
        const story = storyFromText(STORY)
        const withoutCellar = { ...story, project: { ...story.project, dungeons: [] } }

        expect(playedThrough(withoutCellar)).toEqual({ pages: ['Before.', 'Rats!', 'After the rats.'], stop: { type: 'end', endingId: null } })
    })
})
