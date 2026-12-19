import { afterEach, describe, expect, it } from 'vitest'
import type { CardRow, StoredChoice } from '@cyberdeck/core'
import { ref } from 'vue'
import type { CardIdentity } from '../src/player/partyCards'
import { useCardTargets } from '../src/player/useCardTargets'
import { ARMING_DELAY_MILLISECONDS } from '../src/player/useChoiceMenu'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'

afterEach(stopScopes)

const FOES: CardIdentity[] = [
    { characterId: 'rat', key: 'rat/A', name: 'Rat A' },
    { characterId: 'rat', key: 'rat/B', name: 'Rat B' },
    { characterId: 'bat', key: 'bat', name: 'Bat' },
]
const PARTY: CardIdentity[] = [{ characterId: 'bryn', key: 'bryn', name: 'Bryn' }]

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

function targetsOver(choice: StoredChoice | null, selectedIndex: number | null = null) {
    const timers = createFakeTimers()
    const shownChoice = ref(choice)
    const isHeld = ref(false)
    const chosen: string[] = []
    const targets = inScope(() => useCardTargets({
        choice: () => shownChoice.value,
        cards: row => row === 'foes' ? FOES : PARTY,
        selectedIndex: () => selectedIndex,
        isHeld: () => isHeld.value,
        choose: optionId => chosen.push(optionId),
        scheduler: timers.scheduler,
    }))

    return { targets, timers, shownChoice, isHeld, chosen }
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
        targets.move(-1)
        expect(targets.highlightedKey.value).toBe('bat')
        expect(targets.targetedCharacterId.value).toBe('bat')
        targets.move(1)
        targets.move(1)
        expect(targets.highlightedKey.value).toBe('rat/B')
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
        targets.move(1)
        targets.pick()
        targets.pickCard('rat/A')
        targets.pickCard('rat/B')
        expect(chosen).toEqual(['Bat', 'Rat A'])
    })

    it('targets the party on its cards, without a picture on the stage', () => {
        const { targets } = targetsOver(targetChoice(['Bryn'], 'party'))

        expect(targets.highlightedKey.value).toBe('bryn')
        expect(targets.rowTargets.value).toEqual({ party: { keys: ['bryn'], highlightedKey: 'bryn' }, foes: { keys: [], highlightedKey: null } })
        expect(targets.targetedCharacterId.value).toBeNull()
    })
})
