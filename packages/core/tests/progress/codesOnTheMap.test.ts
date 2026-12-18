import { describe, expect, it } from 'vitest'
import { exploreStory, flattenStoredNodes, layOutProgressMap, type PlayableStory } from '../../src/index'
import { findGuidedPath } from '../../src/progress/guidedSearch'
import { storyFromText } from '../runtime/storyFromText'

/** The guide's riddle: tried again in a loop, or given up, after a wrong answer. */
const RIDDLE = [
    '[loop]',
    'What speaks without a mouth?',
    '[ask code: Riddle = an echo | echo]',
    '[if: Riddle is right]',
    'Pass.',
    '[break]',
    '[end]',
    '[choice: Again]',
    '> Think again. = Retry',
    '> Walk away. = Leave',
    '[if: Again is Leave]',
    '[break]',
    '[end]',
    '[end]',
    '[if: Riddle is right]',
    '[ending: Passed]',
    '[end]',
    '[ending: Gave up]',
]

const nodesOf = (story: PlayableStory) => flattenStoredNodes(story.chapters.flatMap(chapter => chapter.nodes))

const pointNames = (story: PlayableStory) =>
    layOutProgressMap(exploreStory(story, () => 0).progress, story).nodes.flatMap(node => node.type === 'point' ? [node.decisionName] : [])

describe('a code on the map', () => {
    it('is followed typed wrong as well as right: what only a wrong answer leads to is on the map', () => {
        const story = storyFromText(RIDDLE)
        const { progress, isWhole } = exploreStory(story, () => 0)
        const endingNames = progress.endingIds.map(endingId => story.project.endings.find(ending => ending.id === endingId)?.name)

        expect(isWhole).toBe(true)
        expect(endingNames.sort()).toEqual(['Gave up', 'Passed'])
        expect(pointNames(story)).toEqual(['Again'])
    })

    it('links an option of the choice before it to where each answer leads', () => {
        const story = storyFromText(['[choice: Door]', '> Knock = Knock', ...RIDDLE])
        const doorId = nodesOf(story).find(node => node.type === 'choice' && story.project.decisions.some(decision =>
            decision.id === node.decisionId && decision.name === 'Door'))?.id
        const door = exploreStory(story, () => 0).progress.points.find(point => point.choiceId === doorId)

        expect(door?.taken.map(option => option.next?.type).sort()).toEqual(['end', 'point'])
    })

    it('is typed right or wrong on a way found by searching, as the way needs', () => {
        const story = storyFromText(RIDDLE)
        const gaveUpId = story.project.endings.find(ending => ending.name === 'Gave up')?.id
        const gaveUp = nodesOf(story).find(node => node.type === 'ending' && node.endingId === gaveUpId)

        const moves = findGuidedPath(story, gaveUp?.id ?? '')

        expect(moves?.map(move => move.type === 'code' ? `code ${String(move.isRight)}` : 'option')).toEqual(['code false', 'option'])
    })
})
