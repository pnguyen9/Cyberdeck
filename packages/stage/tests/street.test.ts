import { afterEach, describe, expect, it } from 'vitest'
import { ref, shallowRef } from 'vue'
import { StoryRuntime, type StoredChoice } from '@cyberdeck/core'
import type { PageInputs } from '../src/input/playerPage'
import { messagesIn } from '../src/i18n/messages'
import { ARMING_DELAY_MILLISECONDS } from '../src/player/useArming'
import { MOTION_MILLISECONDS } from '../src/player/useSceneMotion'
import { useStreet } from '../src/player/useStreet'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'
import { storyFromText } from './storyFromText'

const TOWN = [
    '[choice: Visit as a street of shopfront]',
    '> The chandler’s = Chandler',
    '> The well = Well',
    '> The cellar stairs = Cellar',
    'Inside.',
]

afterEach(stopScopes)

/** The street presenter over the town's choice, its timers and page driven by the test, with what it picked and heard. */
function streetOver(options: { startIndex?: number | null; lessMotion?: boolean } = {}) {
    const story = storyFromText(TOWN)
    const runtime = new StoryRuntime(story)
    const timers = createFakeTimers()
    const isHeld = ref(false)
    const listening: PageInputs[] = []
    const chosen: string[] = []
    let doors = 0

    runtime.start(0)
    const step = runtime.snapshot.step
    const choice = shallowRef<StoredChoice | null>(step.type === 'choice' ? step.choice : null)
    const street = inScope(() => useStreet({
        choice: () => choice.value,
        isHeld: () => isHeld.value,
        startIndex: () => options.startIndex ?? null,
        scheduler: timers.scheduler,
        lessMotion: () => options.lessMotion ?? false,
        page: {
            listenToInputs: inputs => {
                listening.push(inputs)
                return () => listening.splice(listening.indexOf(inputs), 1)
            },
        },
        valueName: valueId => story.project.decisions.flatMap(decision => decision.values).find(value => value.id === valueId)?.name ?? '',
        pictureUrl: (_characterId, name) => name === 'Well' ? 'picture:well' : null,
        choose: optionId => chosen.push(story.project.decisions[0]?.values.find(value =>
            choice.value?.options.find(option => option.id === optionId)?.valueId === value.id)?.name ?? '?'),
        hearEntering: () => {
            doors++
        },
        messages: () => messagesIn('en').player,
    }))
    const pressKey = (code: string, fields: { isRepeat?: boolean; focus?: 'button' | 'other' } = {}) =>
        listening.map(inputs => inputs.pressKey({ code, timeStamp: 0, isRepeat: false, isPlain: true, focus: 'other', ...fields }))

    return { street, timers, isHeld, choice, chosen, pressKey, doors: () => doors }
}

describe('the street presenter', () => {
    it('shows the first building, its sign, its picture or none, and says it in words', () => {
        const { street } = streetOver()

        expect(street.building.value).toMatchObject({ value: 'Chandler', sign: 'The chandler’s', pictureUrl: null })
        expect(street.description.value).toBe('The chandler’s: building 1 of 3.')
        expect(street.caption.value).toBe(messagesIn('en').player.streetHelp)
    })

    it('turns past the buildings with the walk’s turn, round from the last to the first, the buttons held meanwhile', async () => {
        const { street, timers } = streetOver()

        street.press('turnRight')
        expect(street.building.value).toMatchObject({ value: 'Well', pictureUrl: 'picture:well' })
        expect(street.shownScenes.value.map(shown => [shown.scene.value, shown.motionClass]))
            .toEqual([['Well', 'into-turnRight'], ['Chandler', 'out-turnRight']])
        street.press('turnRight')
        expect(street.building.value?.value).toBe('Well')
        await timers.pass(MOTION_MILLISECONDS)
        street.press('turnLeft')
        await timers.pass(MOTION_MILLISECONDS)
        street.press('turnLeft')
        expect(street.building.value?.value).toBe('Cellar')
        expect(street.description.value).toBe('The cellar stairs: building 3 of 3.')
    })

    it('opens on the building asked for', () => {
        expect(streetOver({ startIndex: 2 }).street.building.value?.value).toBe('Cellar')
    })

    it('goes in by forward or Enter once armed, never by Space or a key held down, and shakes on a step back', async () => {
        const { street, timers, chosen, pressKey, doors } = streetOver({ lessMotion: true })

        street.press('forward')
        expect(pressKey('Enter')).toEqual([true])
        expect(chosen).toEqual([])
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        expect(pressKey('Enter', { isRepeat: true })).toEqual([true])
        expect(pressKey('Enter', { focus: 'button' })).toEqual([false])
        expect(chosen).toEqual([])
        street.press('turnRight')
        expect(pressKey('Space')).toEqual([false])
        expect(pressKey('NumpadEnter')).toEqual([true])
        street.press('forward')
        expect([chosen, doors()]).toEqual([['Well', 'Well'], 2])
    })

    it('takes no press while held, and is gone with its choice', async () => {
        const { street, timers, isHeld, choice, chosen } = streetOver()

        await timers.pass(ARMING_DELAY_MILLISECONDS)
        isHeld.value = true
        street.press('turnRight')
        street.press('forward')
        expect([street.building.value?.value, chosen]).toEqual(['Chandler', []])
        street.press('back')
        expect(street.motion.value).toBeNull()
        isHeld.value = false
        street.press('back')
        expect(street.motion.value).toBe('bump')
        choice.value = null
        expect([street.building.value, street.motion.value, street.description.value]).toEqual([null, null, ''])
    })
})
