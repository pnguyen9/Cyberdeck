import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { DEFAULT_BINDINGS, describeInput, type Bindings } from '../src/input/bindings'
import { messagesIn } from '../src/i18n/messages'
import type { PressedInput } from '../src/input/playerPage'
import { useRebinding } from '../src/settings/useRebinding'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

/** The rebinding over a fake page, which hands over the input a test presses while it is listened to. */
function rebindingOver(layout: ReadonlyMap<string, string> | null = null) {
    const bindings = ref<Bindings>(DEFAULT_BINDINGS)
    let take: ((input: PressedInput) => void) | null = null
    const page = {
        takeNextInput: (taker: (input: PressedInput) => void) => {
            take = taker
            return () => {
                take = null
            }
        },
    }
    const rebinding = inScope(() => useRebinding({
        bindings: () => bindings.value,
        setBindings: changed => {
            bindings.value = changed
        },
        layout: () => layout,
        text: () => messagesIn('en').settings,
        describeInput: input => describeInput(input, 'en', layout),
        page,
    }))
    const press = (input: PressedInput) => {
        const taker = take

        take = null
        taker?.(input)
    }

    return { rebinding, bindings, press, isListened: () => take !== null }
}

describe('the rebinding of the player\'s inputs', () => {
    it('gives the next key pressed to the action waiting for it', () => {
        const { rebinding, bindings, press, isListened } = rebindingOver()

        rebinding.listen('log')
        expect(rebinding.listeningFor.value).toBe('log')
        expect(rebinding.notice.value).toContain('“Log”')
        press({ type: 'key', code: 'KeyQ' })
        expect(bindings.value.log).toEqual([{ type: 'key', code: 'KeyL' }, { type: 'key', code: 'KeyQ' }])
        expect(rebinding.listeningFor.value).toBeNull()
        expect(rebinding.notice.value).toBe('Q now does “Log”.')
        expect(isListened()).toBe(false)
    })

    it('takes an input from the action that had it, and says so', () => {
        const { rebinding, bindings, press } = rebindingOver()

        rebinding.listen('log')
        press({ type: 'mouseButton', button: 2 })
        expect(bindings.value.hideText).toEqual([{ type: 'key', code: 'KeyH' }])
        expect(bindings.value.log).toContainEqual({ type: 'mouseButton', button: 2 })
        expect(rebinding.notice.value).toMatch(/now does “Log”, no longer “.+”\./)
    })

    it('cancels on Escape, changing nothing', () => {
        const { rebinding, bindings, press } = rebindingOver()

        rebinding.listen('save')
        press({ type: 'key', code: 'Escape' })
        expect(bindings.value).toEqual(DEFAULT_BINDINGS)
        expect(rebinding.listeningFor.value).toBeNull()
        expect(rebinding.notice.value).toBeNull()
    })

    it('waits for one action at a time, and stops waiting when the settings close', () => {
        const { rebinding, bindings, press, isListened } = rebindingOver()

        rebinding.listen('save')
        rebinding.listen('load')
        press({ type: 'key', code: 'KeyQ' })
        expect(bindings.value.save).toEqual(DEFAULT_BINDINGS.save)
        expect(bindings.value.load).toContainEqual({ type: 'key', code: 'KeyQ' })
        rebinding.listen('map')
        stopScopes()
        expect(isListened()).toBe(false)
    })

    it('removes an input, telling when an action is left with none', () => {
        const { rebinding, bindings } = rebindingOver()

        rebinding.remove('hideText', { type: 'key', code: 'KeyH' })
        expect(rebinding.notice.value).toBeNull()
        rebinding.remove('log', { type: 'key', code: 'KeyL' })
        expect(bindings.value.log).toEqual([])
        expect(rebinding.notice.value).toBe('No key or mouse button does “Log” now, only its button on the screen.')
    })

    it('puts the default keys back, on the player\'s keyboard', () => {
        const { rebinding, bindings } = rebindingOver(new Map([['KeyQ', 'a'], ['KeyA', 'q']]))

        rebinding.remove('auto', { type: 'key', code: 'KeyA' })
        rebinding.resetKeys()
        expect(bindings.value.auto).toEqual([{ type: 'key', code: 'KeyQ' }])
        expect(rebinding.notice.value).toBe('Every action has its default keys again.')
    })
})
