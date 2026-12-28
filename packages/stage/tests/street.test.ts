import { afterEach, describe, expect, it } from 'vitest'
import { ref, shallowRef } from 'vue'
import { StoryRuntime, valueShown, type StoredChoice } from '@cyberdeck/core'
import { messagesIn } from '../src/i18n/messages'
import { ARMING_DELAY_MILLISECONDS } from '../src/player/useArming'
import { LONGEST_MOTION_MILLISECONDS } from '../src/player/useSceneMotion'
import { useRememberedOption } from '../src/player/useRememberedOption'
import { useStreet } from '../src/player/useStreet'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'
import { storyFromText } from './storyFromText'

const TOWN = [
    '[decision: Visit = Chandler as the chandlery | Well | Cellar]',
    '[choice: Visit as a street of shopfront]',
    '> The chandler’s = Chandler',
    '> The well = Well',
    '> The cellar stairs = Cellar',
    'Inside.',
]

afterEach(stopScopes)

/** The street presenter over the town's choice, its timers and page driven by the test, with what it picked and heard. */
function streetOver(options: { entered?: string | string[]; lessMotion?: boolean; town?: string[] } = {}) {
    const story = storyFromText(options.town ?? TOWN)
    const held = ref([options.entered ?? []].flat())
    const runtime = new StoryRuntime(story)
    const timers = createFakeTimers()
    const isHeld = ref(false)
    const rememberedOption = useRememberedOption({ isOn: () => false })
    const chosen: string[] = []
    let doors = 0

    runtime.start(0)
    const step = runtime.snapshot.step
    const choice = shallowRef<StoredChoice | null>(step.type === 'choice' ? step.choice : null)
    const street = inScope(() => useStreet({
        choice: () => choice.value,
        isHeld: () => isHeld.value,
        heldValues: decisionId => held.value.flatMap(name =>
            story.project.decisions.find(decision => decision.id === decisionId)?.values.filter(value => value.name === name).map(value => value.id) ?? []),
        enteredLast: rememberedOption.pickedLastIn,
        scheduler: timers.scheduler,
        lessMotion: () => options.lessMotion ?? false,
        valueName: valueId => story.project.decisions.flatMap(decision => decision.values).find(value => value.id === valueId)?.name ?? '',
        valueWords: valueId => valueShown(story.project.decisions.flatMap(decision => decision.values).find(value => value.id === valueId), story.project),
        pictureUrl: (_characterId, name) => name === 'Well' ? 'picture:well' : null,
        choose: optionId => {
            if (choice.value !== null) {
                rememberedOption.remember(choice.value, optionId)
            }
            chosen.push(story.project.decisions[0]?.values.find(value =>
                choice.value?.options.find(option => option.id === optionId)?.valueId === value.id)?.name ?? '?')
        },
        hearEntering: () => {
            doors++
        },
        messages: () => messagesIn('en').player,
    }))

    /** The street left, its decision holding `names`, then shown again. */
    function showAgain(names: string[]) {
        const shown = choice.value

        choice.value = null
        held.value = names
        choice.value = shown
    }

    return { street, timers, isHeld, choice, chosen, doors: () => doors, showAgain }
}

describe('the street presenter', () => {
    it('shows the first building, its sign, its picture or none, and says it in words', () => {
        const { street } = streetOver()

        expect(street.building.value).toMatchObject({ value: 'Chandler', valueWords: 'the chandlery', sign: 'The chandler’s', pictureUrl: null })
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
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        street.press('turnLeft')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        street.press('turnLeft')
        expect(street.building.value?.value).toBe('Cellar')
        expect(street.description.value).toBe('The cellar stairs: building 3 of 3.')
    })

    it('opens on the building entered last, the one its decision holds', () => {
        expect(streetOver({ entered: 'Cellar' }).street.building.value?.value).toBe('Cellar')
    })

    it('opens on the value held last by a decision of several', () => {
        expect(streetOver({ entered: ['Well', 'Cellar'] }).street.building.value?.value).toBe('Cellar')
    })

    it('opens on the building entered before after the option backing out, on the first when none was', async () => {
        const town = TOWN.map(line => line === '> The cellar stairs = Cellar' ? '> Leave = Cellar [cancel]' : line)
        const { street, timers, showAgain } = streetOver({ town, lessMotion: true })

        expect(streetOver({ town, entered: 'Cellar' }).street.building.value?.value).toBe('Chandler')
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        street.press('turnRight')
        street.goIn()
        showAgain(['Cellar'])
        expect(street.building.value?.value).toBe('Well')
        showAgain([])
        expect(street.building.value?.value).toBe('Chandler')
    })

    it('opens on the building entered among those of one value', async () => {
        const town = TOWN.map(line => line === '> The cellar stairs = Cellar' ? '> The dry well = Well' : line)
        const { street, timers, showAgain } = streetOver({ town, lessMotion: true })

        await timers.pass(ARMING_DELAY_MILLISECONDS)
        street.press('turnLeft')
        street.goIn()
        showAgain(['Well'])
        expect(street.building.value?.sign).toBe('The dry well')
    })

    it('goes in by forward or Enter once armed', async () => {
        const { street, timers, chosen, doors } = streetOver({ lessMotion: true })

        street.press('forward')
        street.goIn()
        expect(chosen).toEqual([])
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        street.press('turnRight')
        street.goIn()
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
