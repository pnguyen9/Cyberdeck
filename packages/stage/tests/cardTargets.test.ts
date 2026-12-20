import { afterEach, describe, expect, it } from 'vitest'
import type { CardRow, StoredChoice } from '@cyberdeck/core'
import { nextTick, ref } from 'vue'
import type { CardIdentity } from '../src/player/partyCards'
import { useCardTargets } from '../src/player/useCardTargets'
import { ARMING_DELAY_MILLISECONDS } from '../src/player/useArming'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'

afterEach(stopScopes)

const FOES: CardIdentity[] = [
    { characterId: 'rat', key: 'rat/A', name: 'Rat A' },
    { characterId: 'rat', key: 'rat/B', name: 'Rat B' },
    { characterId: 'bat', key: 'bat', name: 'Bat' },
]
const PARTY: CardIdentity[] = [{ characterId: 'bryn', key: 'bryn', name: 'Bryn' }]
/** A party of four beside a framed view: Wren and Garran in the left column, Bryn and Corin in the right. */
const FOUR: CardIdentity[] = ['Wren', 'Bryn', 'Garran', 'Corin'].map(name => ({ characterId: name.toLowerCase(), key: name.toLowerCase(), name }))

/** `[choice: Target on foes]` with an option per text, and `Back [cancel]` last. */
function targetChoice(texts: string[], onCards: CardRow = 'foes'): StoredChoice {
    const options = texts.map(text => ({ id: text, text, valueId: text, condition: null }))

    return {
        type: 'choice',
        id: 'target',
        decisionId: 'target',
        onCards,
        options: [...options, { id: 'back', text: 'Back', valueId: 'back', condition: null, cancel: true }],
    }
}

function targetsOver(choice: StoredChoice | null, selectedIndex: number | null = null, party: readonly CardIdentity[] = PARTY) {
    const timers = createFakeTimers()
    const shownChoice = ref(choice)
    const isHeld = ref(false)
    const chosen: string[] = []
    const focused: string[] = []
    const targets = inScope(() => useCardTargets({
        choice: () => shownChoice.value,
        cards: row => row === 'foes' ? FOES : party,
        selectedIndex: () => selectedIndex,
        isHeld: () => isHeld.value,
        isInColumns: row => row === 'party' && party === FOUR,
        choose: optionId => chosen.push(optionId),
        focusCard: key => focused.push(key),
        scheduler: timers.scheduler,
    }))

    return { targets, timers, shownChoice, isHeld, chosen, focused }
}

describe('the targets of a choice on cards', () => {
    it('offers the cards an option names, in the row\'s order, and none for an ordinary choice', () => {
        const { targets, shownChoice } = targetsOver(targetChoice(['Bat', 'Rat A']))

        expect(targets.targets.value.map(target => [target.key, target.optionId])).toEqual([['rat/A', 'Rat A'], ['bat', 'Bat']])
        expect(targets.row.value).toBe('foes')
        shownChoice.value = { ...targetChoice(['Bat']), onCards: undefined } as unknown as StoredChoice
        expect(targets.targets.value).toEqual([])
        expect(targets.row.value).toBeNull()
    })

    it('moves the highlight around the row, and shows the foe targeted on its picture', () => {
        const { targets } = targetsOver(targetChoice(['Rat A', 'Rat B', 'Bat']))

        expect(targets.highlightedKey.value).toBe('rat/A')
        targets.move('left')
        expect(targets.highlightedKey.value).toBe('bat')
        expect(targets.targetedCharacterId.value).toBe('bat')
        targets.move('right')
        targets.move('down')
        expect(targets.highlightedKey.value).toBe('rat/B')
        targets.move('up')
        expect(targets.highlightedKey.value).toBe('rat/A')
    })

    it('shows the card targeted on its own sprite in the view, by its key', () => {
        const { targets } = targetsOver(targetChoice(['Rat A', 'Rat B', 'Bat']))

        targets.move('right')
        expect(targets.targetedFoeKey.value).toBe('rat/B')
        expect(targets.targetedCharacterId.value).toBe('rat')
    })

    it('moves up and down within a column of the party beside the view, and left or right to the other column', () => {
        const { targets } = targetsOver(targetChoice(['Wren', 'Bryn', 'Garran', 'Corin'], 'party'), 1, FOUR)
        const moves = (directions: ('left' | 'right' | 'up' | 'down')[]) => directions.map(direction => {
            targets.move(direction)
            return targets.highlightedKey.value
        })

        expect(targets.highlightedKey.value).toBe('bryn')
        expect(moves(['down', 'down', 'up', 'left', 'down', 'right', 'right'])).toEqual(['corin', 'bryn', 'corin', 'garran', 'wren', 'bryn', 'wren'])
    })

    it('stays on a card with nothing that way, and goes to the nearest card across', () => {
        const { targets } = targetsOver(targetChoice(['Wren', 'Garran', 'Corin'], 'party'), 0, FOUR)
        const moves = (directions: ('left' | 'right' | 'up' | 'down')[]) => directions.map(direction => {
            targets.move(direction)
            return targets.highlightedKey.value
        })

        expect(moves(['right', 'up', 'down', 'left', 'up'])).toEqual(['corin', 'corin', 'corin', 'garran', 'wren'])
    })

    it('starts on the option the choice opens on', () => {
        const { targets } = targetsOver(targetChoice(['Rat A', 'Rat B', 'Bat']), 2)

        expect(targets.highlightedKey.value).toBe('bat')
    })

    it('picks once armed and not held, by Enter or on a card', async () => {
        const { targets, timers, isHeld, chosen } = targetsOver(targetChoice(['Rat A', 'Bat']))

        targets.pick()
        expect(chosen).toEqual([])
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        isHeld.value = true
        targets.pick()
        expect(chosen).toEqual([])
        isHeld.value = false
        targets.move('right')
        targets.pick()
        targets.pickCard('rat/A')
        targets.pickCard('rat/B')
        expect(chosen).toEqual(['Bat', 'Rat A'])
    })

    it('targets the party on its cards, without a picture on the stage', () => {
        const { targets } = targetsOver(targetChoice(['Bryn'], 'party'))

        expect(targets.highlightedKey.value).toBe('bryn')
        expect(targets.rowTargets.value).toEqual({
            party: { keys: ['bryn'], highlightedKey: 'bryn', isHighlightShown: true },
            foes: { keys: [], highlightedKey: null, isHighlightShown: false },
        })
        expect(targets.targetedCharacterId.value).toBeNull()
        expect(targets.targetedFoeKey.value).toBeNull()
    })

    it('focuses the highlighted card as the cards take picks, and the card each arrow reaches', async () => {
        const { targets, timers, focused } = targetsOver(targetChoice(['Rat A', 'Rat B', 'Bat']), 1)

        expect(focused).toEqual([])
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        expect(focused).toEqual(['rat/B'])
        targets.move('right')
        expect(focused).toEqual(['rat/B', 'bat'])
    })

    it('hides the highlight while the focus is away on another button, and shows it again back on the cards or on nothing', async () => {
        const { targets, shownChoice } = targetsOver(targetChoice(['Rat A', 'Bat']))
        const shown = () => [targets.hasFocus.value, targets.rowTargets.value.foes.isHighlightShown, targets.targetedCharacterId.value]

        expect(shown()).toEqual([false, true, 'rat'])
        targets.noteFocus()
        expect(shown()).toEqual([true, true, 'rat'])
        targets.noteBlur(true)
        expect(shown()).toEqual([false, false, null])
        expect(targets.rowTargets.value.foes.highlightedKey).toBe('rat/A')
        targets.noteFocus()
        targets.noteBlur(false)
        expect(shown()).toEqual([false, true, 'rat'])
        targets.noteBlur(true)
        shownChoice.value = targetChoice(['Bat'])
        await nextTick()
        expect(shown()).toEqual([false, true, 'bat'])
    })
    it('keeps the arrows on a card that holds the focus into the next choice on the same row', async () => {
        const { targets, timers, shownChoice, focused } = targetsOver(targetChoice(['Rat A', 'Bat']))

        await timers.pass(ARMING_DELAY_MILLISECONDS)
        targets.noteFocus()
        shownChoice.value = targetChoice(['Rat A', 'Rat B'])
        await nextTick()
        expect(targets.hasFocus.value).toBe(true)
        targets.move('right')
        expect(focused.at(-1)).toBe('rat/B')
    })

    it('leaves the focus on another button the player Tabs to before the cards take picks', async () => {
        const { targets, timers, focused } = targetsOver(targetChoice(['Rat A', 'Bat']))

        targets.noteBlur(true)
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        expect(focused).toEqual([])
        expect(targets.isArmed.value).toBe(true)
    })
})
