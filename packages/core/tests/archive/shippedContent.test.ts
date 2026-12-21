import { describe, expect, it } from 'vitest'
import { contentReachedBy, dungeonsOf, shippedContent, type ChapterDocument, type PlayableStory } from '../../src/index'
import { required } from '../../src/shared/required'
import { storyFromText } from '../runtime/storyFromText'

/**
 * Four chapters: the first plays a scene that plays another; the second walks the cellar, whose marks and every
 * step play scenes, one of which drops the party into the vault, with a Menu button playing Camp; the third plays a
 * scene of its own; the fourth plays nothing. Unplayed is played by no one.
 */
const STORY = [
    '[counter: Danger]',
    '[dungeon: Cellar]',
    '# # # # #',
    '# S . R #',
    '# # # D #',
    '# # # # #',
    '[end]',
    '[at R: play Rats, once]',
    '[at D: way out = Drain]',
    '[every step: set Danger = random 1 3, play Wandering, only if Danger is 1]',
    '[dungeon: Vault]',
    '# # # #',
    '# . V #',
    '# # # #',
    '[end]',
    '[at V: play Treasure]',
    '[dungeon: Attic]',
    '# # # #',
    '# S X #',
    '# # # #',
    '[end]',
    '[at X: way out = Window]',
    '# One',
    '[play: Intro]',
    'Morning.',
    '# Two',
    '[walk: Cellar from S facing east, menu Camp]',
    'Out.',
    '# Three',
    '[play: Farewell]',
    'Evening.',
    '# Four',
    '[walk: Attic from S facing east]',
    'Night.',
    '# Scene: Intro',
    '[play: Nested]',
    'Hello.',
    '# Scene: Nested',
    'Deeper.',
    '# Scene: Rats',
    '[place party: Vault 2,2 facing west]',
    'You fall.',
    '# Scene: Wandering',
    'A rat.',
    '# Scene: Camp',
    'Rest.',
    '# Scene: Treasure',
    'Gold.',
    '# Scene: Farewell',
    'Bye.',
    '# Scene: Unplayed',
    'Nobody comes here.',
]

function game(): { story: PlayableStory; idOf: (title: string) => string; dungeonIdOf: (name: string) => string } {
    const story = storyFromText(STORY)
    const idOf = (title: string) => required(story.chapters.find(document => document.title === title)).id
    const dungeonIdOf = (name: string) => required(dungeonsOf(story.project).find(dungeon => dungeon.name === name)).id

    return { story, idOf, dungeonIdOf }
}

describe('the content a partial export reaches', () => {
    it('follows a scene playing another', () => {
        const { story, idOf } = game()

        expect(contentReachedBy(story.project, story.chapters, [idOf('One')])).toEqual({ sceneIds: [idOf('Intro'), idOf('Nested')], dungeonIds: [] })
    })

    it("follows a walk to its dungeon, its marks' and every step's scenes, its Menu button, and a dungeon a scene places the party in", () => {
        const { story, idOf, dungeonIdOf } = game()

        expect(contentReachedBy(story.project, story.chapters, [idOf('Two')])).toEqual({
            sceneIds: ['Rats', 'Wandering', 'Camp', 'Treasure'].map(idOf),
            dungeonIds: [dungeonIdOf('Cellar'), dungeonIdOf('Vault')],
        })
    })

    it('gathers what each chapter given reaches, in the order of the project, and nothing for a chapter playing none', () => {
        const { story, idOf, dungeonIdOf } = game()

        expect(contentReachedBy(story.project, story.chapters, [idOf('Three'), idOf('One')]).sceneIds).toEqual(['Intro', 'Nested', 'Farewell'].map(idOf))
        expect(contentReachedBy(story.project, story.chapters, [idOf('Four')])).toEqual({ sceneIds: [], dungeonIds: [dungeonIdOf('Attic')] })
    })

    it("follows the translations' nodes too", () => {
        const { story, idOf } = game()
        const four = required(story.chapters.find(document => document.id === idOf('Four')))
        const frenchNodes: ChapterDocument['nodes'] = [{ type: 'play', id: 'fr-play', sceneId: idOf('Farewell') }]
        const translated: ChapterDocument = { ...four, translations: { fr: { title: 'Quatre', nodes: frenchNodes } } }
        const documents = story.chapters.map(document => document.id === translated.id ? translated : document)

        expect(contentReachedBy(story.project, documents, [translated.id]).sceneIds).toEqual([idOf('Farewell')])
    })

    it('ships every scene and dungeon with every chapter, a scene nothing plays included, and only what is reached otherwise', () => {
        const { story, idOf, dungeonIdOf } = game()
        const everyChapter = shippedContent(story.project, story.chapters, story.project.chapterOrder)

        expect(everyChapter.sceneIds).toEqual(story.project.sceneOrder)
        expect(everyChapter.sceneIds).toContain(idOf('Unplayed'))
        expect(everyChapter.dungeonIds).toEqual(['Cellar', 'Vault', 'Attic'].map(dungeonIdOf))
        expect(shippedContent(story.project, story.chapters, [idOf('One')])).toEqual({ sceneIds: [idOf('Intro'), idOf('Nested')], dungeonIds: [] })
    })
})
