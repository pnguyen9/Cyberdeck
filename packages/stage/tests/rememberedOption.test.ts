import { describe, expect, it } from 'vitest'
import type { StoredChoice } from '@cyberdeck/core'
import { ref } from 'vue'
import { useRememberedOption } from '../src/player/useRememberedOption'

function choiceOf(count: number): StoredChoice {
    const options = Array.from({ length: count }, (_unused, index) => ({ id: `option-${String(index)}`, text: `Option ${String(index)}` }))

    return { options } as unknown as StoredChoice
}

const BACK = { id: 'back', text: 'Back', valueId: 'back', condition: null, cancel: true as const }

function rememberedOver(isOn = true) {
    const setting = ref(isOn)

    return { setting, remembered: useRememberedOption({ isOn: () => setting.value }) }
}

describe('the remembered option', () => {
    it('selects nothing before the player picks', () => {
        expect(rememberedOver().remembered.selectedIndexOf(choiceOf(3))).toBeNull()
    })

    it('selects the place picked last in the next choice', () => {
        const { remembered } = rememberedOver()

        remembered.remember(choiceOf(3), 'option-2')
        expect(remembered.selectedIndexOf(choiceOf(4))).toBe(2)
        remembered.remember(choiceOf(4), 'option-0')
        expect(remembered.selectedIndexOf(choiceOf(3))).toBe(0)
    })

    it('selects the last option of a choice with fewer, and nothing in one without', () => {
        const { remembered } = rememberedOver()

        remembered.remember(choiceOf(4), 'option-3')
        expect(remembered.selectedIndexOf(choiceOf(2))).toBe(1)
        expect(remembered.selectedIndexOf(choiceOf(0))).toBeNull()
        expect(remembered.selectedIndexOf(choiceOf(4))).toBe(3)
    })

    it('selects nothing while the setting is off, but notes the picks for when it is turned on', () => {
        const { setting, remembered } = rememberedOver(false)

        remembered.remember(choiceOf(3), 'option-1')
        expect(remembered.selectedIndexOf(choiceOf(3))).toBeNull()
        setting.value = true
        expect(remembered.selectedIndexOf(choiceOf(3))).toBe(1)
    })

    it('ignores an option the choice does not show', () => {
        const { remembered } = rememberedOver()

        remembered.remember(choiceOf(3), 'option-1')
        remembered.remember(choiceOf(3), 'elsewhere')
        expect(remembered.selectedIndexOf(choiceOf(3))).toBe(1)
    })

    it('opens a choice backed out of on the option picked in it, whatever the setting, until the next pick', () => {
        const { remembered } = rememberedOver(false)
        const actions = { ...choiceOf(3), id: 'actions' }
        const targets = { ...choiceOf(2), id: 'targets', options: [...choiceOf(1).options, BACK] }

        remembered.remember(actions, 'option-2')
        expect(remembered.selectedIndexOf(actions)).toBeNull()
        remembered.remember(targets, 'back')
        expect(remembered.selectedIndexOf(actions)).toBe(2)
        expect(remembered.selectedIndexOf(targets)).toBeNull()
        remembered.remember(actions, 'option-0')
        expect(remembered.selectedIndexOf(actions)).toBeNull()
    })

    it('keeps the place picked last when the player backs out', () => {
        const { remembered } = rememberedOver()
        const withBack = { ...choiceOf(2), id: 'targets', options: [...choiceOf(1).options, BACK] }

        remembered.remember(choiceOf(3), 'option-0')
        remembered.remember(withBack, 'back')
        expect(remembered.selectedIndexOf(choiceOf(3))).toBe(0)
    })
})
