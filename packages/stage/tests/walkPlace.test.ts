import { afterEach, describe, expect, it } from 'vitest'
import { effectScope, shallowRef, type EffectScope } from 'vue'
import { projectIn, StoryRuntime } from '@cyberdeck/core'
import { messagesIn } from '../src/i18n/messages'
import { useWalk } from '../src/player/useWalk'
import { needleTurn, useWalkPlace } from '../src/player/useWalkPlace'
import { createFakeTimers } from './fakeTimers'
import { storyFromText } from './storyFromText'

/**
 * A cellar named for players, walked from S facing east: its far end a wax store from W on, the corridor named back
 * from C on.
 *
 *   column 1 2 3 4 5
 *   row 2  # S C W #
 */
const CELLAR = [
    '[dungeon: Cellar, named The old cellar]',
    '# # # # #',
    '# S C W #',
    '# # # # #',
    '[end]',
    '[at W: named The wax store]',
    '[at C: named The old cellar]',
    '# Down',
    '[walk: Cellar from S facing east]',
]

const scopes: EffectScope[] = []

afterEach(() => {
    scopes.splice(0).forEach(scope => scope.stop())
})

/** The walk and its place, built as the player builds them, over a runtime at the cellar's walk. */
function walkTheCellar(options: { lessMotion?: boolean; language?: 'en' | 'fr' } = {}) {
    const story = storyFromText(CELLAR)
    const runtime = new StoryRuntime(story)
    const snapshot = shallowRef(runtime.snapshot)
    const scope = effectScope()
    const language = options.language ?? 'en'

    scopes.push(scope)
    runtime.start(0)
    snapshot.value = runtime.snapshot
    const built = scope.run(() => {
        const walk = useWalk({
            snapshot: () => snapshot.value,
            dungeons: () => [],
            scheduler: createFakeTimers().scheduler,
            lessMotion: () => true,
            move: command => {
                const outcome = runtime.walk(command)

                snapshot.value = runtime.snapshot
                return outcome
            },
            openMenu: () => undefined,
            hear: () => undefined,
            pictures: { background: () => null, picture: () => null, characterName: () => '' },
            placeNews: () => place.news.value,
            messages: () => messagesIn(language).player,
        })
        const place = useWalkPlace({
            walking: () => walk.walking.value,
            project: () => projectIn(story.project, language),
            lessMotion: () => options.lessMotion ?? false,
            messages: () => messagesIn(language).player,
        })

        return { walk, place }
    })

    if (built === undefined) {
        throw new Error('The effect scope ran nothing')
    }
    return built
}

describe('the place panel of a walk', () => {
    it('shows the dungeon’s name for players, then the name of each named square stepped onto, from there on', () => {
        const { walk, place } = walkTheCellar()

        expect(place.shown.value?.name).toBe('The old cellar')
        walk.press('forward')
        walk.press('forward')
        expect(place.shown.value?.name).toBe('The wax store')
        walk.press('turnLeft')
        expect(place.shown.value?.name).toBe('The wax store')
        walk.press('turnLeft')
        walk.press('forward')
        expect(place.shown.value?.name).toBe('The old cellar')
    })

    it('tells screen readers the name as the walk shows and when a move changes it, and not again after', () => {
        const { walk, place } = walkTheCellar()

        expect(walk.description.value).toMatch(/^Place: The old cellar\. Facing east\./)
        walk.press('forward')
        expect(place.news.value).toBe('')
        walk.press('forward')
        expect(walk.description.value).toMatch(/^You step forward\. Place: The wax store\. Facing east\./)
        walk.press('turnLeft')
        expect(walk.description.value).toMatch(/^You turn left\. Facing north\./)
    })

    it('points the needle at the way faced, swinging the short way round, or snapping with less motion', () => {
        const { walk, place } = walkTheCellar()

        expect(place.shown.value).toMatchObject({ needleDegrees: 90, swings: true })
        expect(place.shown.value?.points.map(point => [point.letter, point.isFaced])).toEqual([['N', false], ['E', true], ['S', false], ['W', false]])
        walk.press('turnLeft')
        walk.press('turnLeft')
        walk.press('turnLeft')
        expect(place.shown.value?.needleDegrees).toBe(-180)
        expect(walkTheCellar({ lessMotion: true }).place.shown.value?.swings).toBe(false)
    })

    it('reads the compass’s letters in the language played', () => {
        expect(walkTheCellar({ language: 'fr' }).place.shown.value?.points.map(point => point.letter)).toEqual(['N', 'E', 'S', 'O'])
    })
})

describe('the needle’s turn', () => {
    it('goes the short way round from where it points', () => {
        expect([needleTurn(0, 'west'), needleTurn(270, 'north'), needleTurn(-90, 'south'), needleTurn(360, 'east')]).toEqual([-90, 360, -180, 450])
    })
})
