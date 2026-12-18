import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { messagesIn } from '../src/i18n/messages'
import { useSaveLoadPanel } from '../src/player/useSaveLoadPanel'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

describe('the save and load panel', () => {
    it('is titled by what it does, in the player\'s language', () => {
        const mode = ref<'save' | 'load'>('save')
        const panel = inScope(() => useSaveLoadPanel({ mode: () => mode.value, messages: () => messagesIn('fr').saveLoad }))

        expect(panel.title.value).toBe('Sauvegarder')
        mode.value = 'load'
        expect(panel.title.value).toBe('Charger')
    })

    it('keeps the scrolling keys for its slots, scrolling them, and leaves the others to the story', () => {
        const panel = inScope(() => useSaveLoadPanel({ mode: () => 'load', messages: () => messagesIn('en').saveLoad }))

        expect(panel.pressKey('Home')).toBe('contained')
        expect(panel.pressKey('Enter')).toBe('unused')
    })
})
