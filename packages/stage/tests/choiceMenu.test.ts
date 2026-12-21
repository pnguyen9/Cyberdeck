import { afterEach, describe, expect, it } from 'vitest'
import type { StoredChoice } from '@cyberdeck/core'
import { ref } from 'vue'
import type { FocusStep } from '../src/app/useDialogFocus'
import type { PageInputs } from '../src/input/playerPage'
import { messagesIn } from '../src/i18n/messages'
import { ARMING_DELAY_MILLISECONDS } from '../src/player/useArming'
import { useChoiceMenu, type ChoiceTime } from '../src/player/useChoiceMenu'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'

afterEach(stopScopes)

function choiceOf(count: number, fields: Partial<StoredChoice> = {}): StoredChoice {
    const options = Array.from({ length: count }, (_unused, index) => ({ id: `option-${String(index)}`, text: `Option ${String(index)}` }))

    return { options, ...fields } as unknown as StoredChoice
}

/** A choice's menu over fake timers and a page whose listening is kept, with the focus steps and picks it asked for. */
function menuOver(choice: StoredChoice, time: ChoiceTime | null = null, selectedIndex: number | null = null) {
    const timers = createFakeTimers()
    const move = ref<string | null>(null)
    const isHeld = ref(false)
    const shownChoice = ref(choice)
    const listening: PageInputs[] = []
    const focusSteps: FocusStep[] = []
    const chosen: string[] = []
    const focusedIndexes: number[] = []
    const menu = inScope(() => useChoiceMenu({
        choice: () => shownChoice.value,
        time: () => time,
        scheduler: timers.scheduler,
        page: {
            listenToInputs: inputs => {
                listening.push(inputs)
                return () => listening.splice(listening.indexOf(inputs), 1)
            },
        },
        stepOptionFocus: move => focusSteps.push(move),
        selectedIndex: () => selectedIndex,
        focusOption: index => focusedIndexes.push(index),
        choose: optionId => chosen.push(optionId),
        text: () => messagesIn('en').player,
        isHeld: () => isHeld.value,
        move: () => move.value,
    }))

    return { timers, menu, shownChoice, move, isHeld, listening, focusSteps, chosen, focusedIndexes }
}

function key(code: string, fields: { isRepeat?: boolean; focus?: 'button' | 'other' } = {}) {
    return { code, timeStamp: 0, isRepeat: false, isPlain: true, focus: 'other' as const, ...fields }
}

describe('a choice\'s options', () => {
    it('ignore clicks until the arming delay has passed', async () => {
        const { timers, menu, chosen } = menuOver(choiceOf(2))

        menu.start()
        menu.choose('option-0')
        await timers.pass(ARMING_DELAY_MILLISECONDS - 1)
        expect(menu.isArmed.value).toBe(false)
        menu.choose('option-0')
        await timers.pass(1)
        expect(menu.isArmed.value).toBe(true)
        menu.choose('option-1')
        expect(chosen).toEqual(['option-1'])
    })

    it('are drawn compact from five on', () => {
        expect(menuOver(choiceOf(4)).menu.isCompact.value).toBe(false)
        expect(menuOver(choiceOf(5)).menu.isCompact.value).toBe(true)
    })

    it('are drawn compact from four with one backing out, which counts as a fifth', () => {
        const options = [...choiceOf(4).options, { id: 'back', text: 'Back', cancel: true }] as StoredChoice['options']

        expect(menuOver(choiceOf(0, { options: options.slice(1) })).menu.isCompact.value).toBe(false)
        expect(menuOver(choiceOf(0, { options })).menu.isCompact.value).toBe(true)
    })

    it('below the stage make a row of up to three, two by two for four, then three or four columns', () => {
        const { menu, shownChoice } = menuOver(choiceOf(1))
        const columns = [1, 2, 3, 4, 5, 6, 7, 9].map(count => {
            shownChoice.value = choiceOf(count)
            return menu.columnsBelow.value
        })

        expect(columns).toEqual([1, 2, 3, 2, 3, 3, 4, 4])
    })
})

describe('a choice picked on cards', () => {
    it('lists no option of its own, and says how to pick a card', () => {
        const { menu, shownChoice } = menuOver(choiceOf(2, { onCards: 'foes' }))

        expect(menu.listedOptions.value).toEqual([])
        expect(menu.targetPrompt.value).toBe('Pick one with the arrows and Enter, or click it.')
        shownChoice.value = choiceOf(2)
        expect(menu.targetPrompt.value).toBeNull()
    })

    it('names the move the card is picked for, picked just before', () => {
        const { menu, move } = menuOver(choiceOf(2, { onCards: 'foes' }))

        move.value = 'Wren strikes'
        expect(menu.targetPrompt.value).toBe('Wren strikes — pick a target with the arrows and Enter, or click it.')
    })
})

describe('a timed choice', () => {
    it('shows the time left on the option waiting takes', () => {
        const options = [{ id: 'stay', text: 'Stay' }, { id: 'wait', text: 'Wait', timeout: true }]
        const { menu } = menuOver({ options } as unknown as StoredChoice, { leftMs: 1500, limitMs: 3000 })

        expect(menu.waitedOptionId.value).toBe('wait')
        expect(menu.timeBarStyle.value).toEqual({ '--time-left': '0.5', animationDuration: '1500ms' })
        expect([menu.ariaLabelOf('stay'), menu.ariaLabelOf('wait')]).toEqual([undefined, messagesIn('en').player.takenWhenTimeRunsOut({ option: 'Wait' })])
    })

    it('has no waited option while no time runs', () => {
        const options = [{ id: 'wait', text: 'Wait', timeout: true }]
        const { menu } = menuOver({ options } as unknown as StoredChoice)

        expect(menu.waitedOptionId.value).toBeNull()
        expect(menu.timeBarStyle.value).toBeUndefined()
        expect(menu.ariaLabelOf('wait')).toBeUndefined()
    })
})

describe('the keys of a choice', () => {
    it('step through the options with the arrows, entering from the first going down and the last going up', () => {
        const { menu, focusSteps } = menuOver(choiceOf(3))

        expect(menu.pressKey(key('ArrowDown'))).toBe(true)
        expect(menu.pressKey(key('ArrowUp'))).toBe(true)
        expect(focusSteps).toEqual([{ step: 1, enteringIndex: 0, wraps: true }, { step: -1, enteringIndex: 2, wraps: true }])
    })

    it('leave every other key, and a menu without options, to the player', () => {
        const { menu, focusSteps } = menuOver(choiceOf(3))

        expect(menu.pressKey(key('ArrowLeft'))).toBe(false)
        expect(menu.pressKey(key('Enter'))).toBe(false)
        expect(menuOver(choiceOf(0)).menu.pressKey(key('ArrowDown'))).toBe(false)
        expect(focusSteps).toEqual([])
    })

    it('are listened to from the start, leaving the mouse buttons, until the scope ends with the arming called off', () => {
        const { timers, menu, listening, focusSteps } = menuOver(choiceOf(2))

        expect(listening).toHaveLength(0)
        menu.start()
        expect(listening).toHaveLength(1)
        expect(listening[0]?.pressKey(key('ArrowDown'))).toBe(true)
        expect(listening[0]?.pressButton(0)).toBe(false)
        expect(focusSteps).toHaveLength(1)
        stopScopes()
        expect(listening).toHaveLength(0)
        expect(timers.waitingCount()).toBe(0)
    })
})

describe('the option selected as a choice appears', () => {
    it('takes the focus once the options are armed, not before', async () => {
        const { timers, menu, focusedIndexes } = menuOver(choiceOf(3), null, 2)

        menu.start()
        await timers.pass(ARMING_DELAY_MILLISECONDS - 1)
        expect(focusedIndexes).toEqual([])
        await timers.pass(1)
        expect(focusedIndexes).toEqual([2])
    })

    it('leaves the focus where the arrows moved it during the arming delay', async () => {
        const { timers, menu, focusedIndexes } = menuOver(choiceOf(3), null, 2)

        menu.start()
        menu.pressKey(key('ArrowDown'))
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        expect(focusedIndexes).toEqual([])
    })

    it('is the first option when none is selected, or when the one selected backs out', async () => {
        const unselected = menuOver(choiceOf(3))
        const options = [...choiceOf(2).options, { id: 'back', text: 'Back', cancel: true }] as StoredChoice['options']
        const backingOut = menuOver(choiceOf(0, { options }), null, 2)

        unselected.menu.start()
        backingOut.menu.start()
        await unselected.timers.pass(ARMING_DELAY_MILLISECONDS)
        await backingOut.timers.pass(ARMING_DELAY_MILLISECONDS)
        expect(unselected.focusedIndexes).toEqual([0])
        expect(backingOut.focusedIndexes).toEqual([0])
    })

    it('is none at a choice picked on cards, which lists no option', async () => {
        const { timers, menu, focusedIndexes } = menuOver(choiceOf(3, { onCards: 'foes' }))

        menu.start()
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        expect(focusedIndexes).toEqual([])
    })

    it('is not pressed by Enter or Space held down, which a fresh press still does', () => {
        const { menu } = menuOver(choiceOf(3), null, 0)

        expect(menu.pressKey(key('Enter', { isRepeat: true, focus: 'button' }))).toBe(true)
        expect(menu.pressKey(key('Space', { isRepeat: true, focus: 'button' }))).toBe(true)
        expect(menu.pressKey(key('Enter', { focus: 'button' }))).toBe(false)
    })

    it('is pressed by Space as by Enter, before any arrow', () => {
        const { menu } = menuOver(choiceOf(3))

        expect(menu.pressKey(key('Space', { focus: 'button' }))).toBe(false)
        expect(menu.pressKey(key('Enter', { focus: 'button' }))).toBe(false)
    })
})

describe('the options of a choice whose buttons stay, held', () => {
    it('take no press while held, and the same press once the hold is over', async () => {
        const { timers, menu, isHeld, chosen } = menuOver(choiceOf(2))

        menu.start()
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        isHeld.value = true
        menu.choose('option-1')
        expect(chosen).toEqual([])
        isHeld.value = false
        menu.choose('option-1')
        expect(chosen).toEqual(['option-1'])
    })

    it('give the focus back to the selected place once the hold is over, unless the arrows moved it meanwhile', async () => {
        const { timers, menu, isHeld, focusedIndexes } = menuOver(choiceOf(3), null, 2)

        menu.start()
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        isHeld.value = true
        await timers.pass(0)
        isHeld.value = false
        await timers.pass(0)
        expect(focusedIndexes).toEqual([2, 2])
        isHeld.value = true
        await timers.pass(0)
        menu.pressKey(key('ArrowUp'))
        isHeld.value = false
        await timers.pass(0)
        expect(focusedIndexes).toEqual([2, 2])
    })

    it('leave the focus on the option picked once the hold is over, when none is selected', async () => {
        const { timers, menu, isHeld, focusedIndexes } = menuOver(choiceOf(3))

        menu.start()
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        isHeld.value = true
        await timers.pass(0)
        isHeld.value = false
        await timers.pass(0)
        expect(focusedIndexes).toEqual([0])
    })
})
