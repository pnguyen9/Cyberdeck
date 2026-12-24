import { createApp, ref, shallowRef } from 'vue'
import { describe, expect, it } from 'vitest'
import type { Locale } from '../src/i18n/locale'
import { keyboardLayoutPlugin, type KeyboardLayout } from '../src/input/keyboardLayout'
import { arrowKeyTurn, keyNameIn, useKeyName } from '../src/input/useKeyName'

describe('a key name', () => {
    it('names a key in the language of the screens, renamed when the language changes', () => {
        const locale = ref<Locale>('en')
        const escapeKey = keyNameIn('Escape', locale, shallowRef(null))

        expect(escapeKey.value).toBe('Esc')
        locale.value = 'fr'
        expect(escapeKey.value).toBe('Échap')
    })

    it('names a letter as printed on the keyboard, once its layout is known', () => {
        const layout = shallowRef<KeyboardLayout | null>(null)
        const letterKey = keyNameIn('KeyQ', ref<Locale>('en'), layout)

        expect(letterKey.value).toBe('Q')
        layout.value = new Map([['KeyQ', 'a']])
        expect(letterKey.value).toBe('A')
    })

    it('takes the layout the application was given', () => {
        const app = createApp({}).use(keyboardLayoutPlugin(shallowRef(new Map([['KeyQ', 'a']]))))

        expect(app.runWithContext(() => useKeyName('KeyQ').value)).toBe('A')
        expect(app.runWithContext(() => useKeyName('Escape').value)).toBe('Esc')
    })
})

describe('an arrow key\'s name', () => {
    it('turns from pointing left, every other key\'s being no arrow', () => {
        expect(['←', '↑', '→', '↓'].map(arrowKeyTurn)).toEqual([0, 90, 180, 270])
        expect(['K', 'Esc', '←→', ''].map(arrowKeyTurn)).toEqual([null, null, null, null])
    })
})
