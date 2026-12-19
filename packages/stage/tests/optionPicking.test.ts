import { describe, expect, it } from 'vitest'
import type { StoredChoice } from '@cyberdeck/core'
import { useOptionPicking } from '../src/player/useOptionPicking'

const CHOICE: StoredChoice = {
    type: 'choice',
    id: 'act',
    decisionId: 'act',
    options: [
        { id: 'strike', text: 'Strike', valueId: 'strike', condition: null },
        { id: 'guard', text: 'Guard', valueId: 'guard', condition: null },
        { id: 'back', text: 'Back', valueId: 'back', condition: null, cancel: true },
    ],
}

function pickingOver(isHeld = false) {
    const chosen: string[] = []
    const picking = useOptionPicking({ choice: () => CHOICE, isHeld: () => isHeld, choose: optionId => chosen.push(optionId), isRemembering: () => true })

    return { picking, chosen }
}

describe('picking among a choice\'s options', () => {
    it('plays the option picked and remembers its place', () => {
        const { picking, chosen } = pickingOver()

        picking.chooseOption('guard')
        expect(chosen).toEqual(['guard'])
        expect(picking.rememberedOption.selectedIndexOf(CHOICE)).toBe(1)
    })

    it('backs out by the cancelling option, unless the choice is held', () => {
        const free = pickingOver()
        const held = pickingOver(true)

        free.picking.cancelChoice()
        held.picking.cancelChoice()
        expect([free.chosen, held.chosen]).toEqual([['back'], []])
    })
})
