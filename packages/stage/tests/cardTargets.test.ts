import { afterEach, describe, expect, it } from 'vitest'
import type { CardRow, StoredChoice } from '@cyberdeck/core'
import { nextTick, ref } from 'vue'
import type { Box } from '../src/input/arrowNavigation'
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
/** A party of four beside a framed view: Wren and Bryn in the left column, Garran and Corin in the right. */
const FOUR: CardIdentity[] = ['Wren', 'Bryn', 'Garran', 'Corin'].map(name => ({ characterId: name.toLowerCase(), key: name.toLowerCase(), name }))

/**
 * Where the cards stand: the foes in a line along the top, the party of four in two columns beside a framed view (Wren
 * over Bryn on the left, Garran over Corin on the right), and the button backing out at the bottom, in the middle.
 */
const BOXES: Readonly<Record<string, Box>> = {
    'rat/A': { left: 0, top: 0, width: 100, height: 140 },
    'rat/B': { left: 120, top: 0, width: 100, height: 140 },
    bat: { left: 240, top: 0, width: 100, height: 140 },
    bryn: { left: 0, top: 160, width: 100, height: 140 },
    wren: { left: 0, top: 0, width: 100, height: 140 },
    garran: { left: 400, top: 0, width: 100, height: 140 },
    corin: { left: 400, top: 160, width: 100, height: 140 },
}
const BACK_OUT_BOX: Box = { left: 150, top: 400, width: 100, height: 40 }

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
    const isBackOutFocused = ref(false)
    const targets = inScope(() => useCardTargets({
        choice: () => shownChoice.value,
        cards: row => row === 'foes' ? FOES : party,
        selectedIndex: () => selectedIndex,
        isHeld: () => isHeld.value,
        cardBox: key => BOXES[key] ?? null,
        backOut: () => ({
            box: () => BACK_OUT_BOX,
            hasFocus: () => isBackOutFocused.value,
            focus: () => {
                isBackOutFocused.value = true
                focused.push('back')
            },
        }),
        choose: optionId => chosen.push(optionId),
        focusCard: key => {
            isBackOutFocused.value = false
            focused.push(key)
        },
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
        expect(targets.pictureTargets.value.markedCharacterId).toBe('bat')
        targets.move('right')
        targets.move('right')
        expect(targets.highlightedKey.value).toBe('rat/B')
    })

    it('reaches the button backing out going down, and comes back up to the card above it', () => {
        const { targets, focused } = targetsOver(targetChoice(['Rat A', 'Rat B', 'Bat']))

        targets.move('down')
        expect(focused).toEqual(['back'])
        expect(targets.highlightedKey.value).toBe('rat/A')
        targets.move('up')
        expect(focused).toEqual(['back', 'rat/B'])
        expect(targets.highlightedKey.value).toBe('rat/B')
    })

    it('shows the card targeted on its own sprite in the view, by its key', () => {
        const { targets } = targetsOver(targetChoice(['Rat A', 'Rat B', 'Bat']))

        targets.move('right')
        expect(targets.pictureTargets.value.markedKey).toBe('rat/B')
        expect(targets.pictureTargets.value.markedCharacterId).toBe('rat')
    })

    it('moves up and down within a column of the party beside the view, and left or right to the other column', () => {
        const { targets } = targetsOver(targetChoice(['Wren', 'Bryn', 'Garran', 'Corin'], 'party'), 1, FOUR)
        const moves = (directions: ('left' | 'right' | 'up' | 'down')[]) => directions.map(direction => {
            targets.move(direction)
            return targets.highlightedKey.value
        })

        expect(targets.highlightedKey.value).toBe('bryn')
        expect(moves(['up', 'up', 'up', 'right', 'down', 'left', 'left'])).toEqual(['wren', 'bryn', 'wren', 'garran', 'corin', 'bryn', 'corin'])
    })

    it('goes down from the lowest card of a column to the button backing out, and back up to that card', () => {
        const { targets, focused } = targetsOver(targetChoice(['Wren', 'Bryn', 'Garran', 'Corin'], 'party'), 0, FOUR)

        targets.move('down')
        targets.move('down')
        expect(focused).toEqual(['bryn', 'back'])
        targets.move('down')
        targets.move('up')
        expect(focused).toEqual(['bryn', 'back', 'back', 'bryn'])
    })

    it('goes from a card alone in its row or column to the nearest card that way, and stays with none', () => {
        const { targets } = targetsOver(targetChoice(['Wren', 'Bryn', 'Corin'], 'party'), 0, FOUR)
        const moves = (directions: ('left' | 'right' | 'up' | 'down')[]) => directions.map(direction => {
            targets.move(direction)
            return targets.highlightedKey.value
        })

        expect(moves(['right', 'up', 'left', 'up'])).toEqual(['corin', 'wren', 'wren', 'bryn'])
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

})

describe('the foes\' pictures and the pointer at a choice on cards', () => {
    it('offers the foes\' pictures as their cards, a shared picture standing for the card highlighted', () => {
        const { targets } = targetsOver(targetChoice(['Rat A', 'Rat B', 'Bat']))

        expect(targets.pictureTargets.value.keys).toEqual(['rat/A', 'rat/B', 'bat'])
        expect(targets.pictureTargets.value.characterKeys).toEqual({ rat: 'rat/A', bat: 'bat' })
        targets.move('right')
        expect(targets.pictureTargets.value.characterKeys).toEqual({ rat: 'rat/B', bat: 'bat' })
    })

    it('picks a foe by its picture once armed, as by its card', async () => {
        const { targets, timers, chosen } = targetsOver(targetChoice(['Rat A', 'Bat']))

        targets.pickCard(targets.pictureTargets.value.characterKeys.bat ?? '')
        expect(chosen).toEqual([])
        await timers.pass(ARMING_DELAY_MILLISECONDS)
        targets.pickCard(targets.pictureTargets.value.characterKeys.bat ?? '')
        expect(chosen).toEqual(['Bat'])
    })

    it('moves the highlight to the card or the picture under the pointer, one card marked, and Enter picks it', async () => {
        const { targets, timers, chosen, focused } = targetsOver(targetChoice(['Rat A', 'Rat B', 'Bat']))

        await timers.pass(ARMING_DELAY_MILLISECONDS)
        targets.noteFocus()
        targets.point('bat')
        expect(targets.highlightedKey.value).toBe('bat')
        expect(focused.at(-1)).toBe('bat')
        expect(targets.pictureTargets.value).toMatchObject({ markedKey: 'bat', markedCharacterId: 'bat' })
        targets.point(null)
        targets.move('left')
        expect(targets.pictureTargets.value.markedKey).toBe('rat/B')
        targets.point(targets.pictureTargets.value.characterKeys.bat ?? null)
        targets.pick()
        expect(chosen).toEqual(['Bat'])
    })

    it('with the focus away, shows the highlight only while the pointer is on its card, and leaves the focus there', () => {
        const { targets, focused } = targetsOver(targetChoice(['Rat A', 'Bat']))

        targets.noteBlur(true)
        targets.point('bat')
        expect(targets.rowTargets.value.foes).toMatchObject({ highlightedKey: 'bat', isHighlightShown: true })
        expect(focused).toEqual([])
        targets.point(null)
        expect(targets.rowTargets.value.foes.isHighlightShown).toBe(false)
        expect(targets.pictureTargets.value.markedKey).toBeNull()
    })

    it('moves the highlight to no card pointed at that the choice does not offer, and forgets the pointer at the next choice', async () => {
        const { targets, shownChoice } = targetsOver(targetChoice(['Rat A', 'Rat B']))

        targets.point('bat')
        expect(targets.highlightedKey.value).toBe('rat/A')
        targets.noteBlur(true)
        targets.point('rat/B')
        shownChoice.value = targetChoice(['Rat B'])
        await nextTick()
        targets.noteBlur(true)
        expect(targets.rowTargets.value.foes.isHighlightShown).toBe(false)
    })

})

describe('the targets of a choice on cards and the keyboard focus', () => {
    it('targets the party on its cards, without a picture on the stage', () => {
        const { targets } = targetsOver(targetChoice(['Bryn'], 'party'))

        expect(targets.highlightedKey.value).toBe('bryn')
        expect(targets.rowTargets.value).toEqual({
            party: { keys: ['bryn'], highlightedKey: 'bryn', isHighlightShown: true },
            foes: { keys: [], highlightedKey: null, isHighlightShown: false },
        })
        expect(targets.pictureTargets.value).toEqual({ keys: [], characterKeys: {}, markedKey: null, markedCharacterId: null })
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
        const shown = () => [targets.rowTargets.value.foes.isHighlightShown, targets.pictureTargets.value.markedCharacterId]

        expect(shown()).toEqual([true, 'rat'])
        targets.noteFocus()
        expect(shown()).toEqual([true, 'rat'])
        targets.noteBlur(true)
        expect(shown()).toEqual([false, null])
        expect(targets.rowTargets.value.foes.highlightedKey).toBe('rat/A')
        targets.noteFocus()
        targets.noteBlur(false)
        expect(shown()).toEqual([true, 'rat'])
        targets.noteBlur(true)
        shownChoice.value = targetChoice(['Bat'])
        await nextTick()
        expect(shown()).toEqual([true, 'bat'])
    })
    it('keeps the arrows on a card that holds the focus into the next choice on the same row', async () => {
        const { targets, timers, shownChoice, focused } = targetsOver(targetChoice(['Rat A', 'Bat']))

        await timers.pass(ARMING_DELAY_MILLISECONDS)
        targets.noteFocus()
        shownChoice.value = targetChoice(['Rat A', 'Rat B'])
        await nextTick()
        expect(targets.rowTargets.value.foes.isHighlightShown).toBe(true)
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
