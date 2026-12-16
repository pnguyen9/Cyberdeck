import { describe, expect, it } from 'vitest'
import { inDialogLanguage } from '../src/dialogLanguage.js'

const TITLES = { en: 'Where to keep the saves', fr: 'Où conserver les sauvegardes' }

describe('the words of a dialog', () => {
    it('are in the page\'s language', () => {
        expect(inDialogLanguage(TITLES, 'fr')).toBe('Où conserver les sauvegardes')
        expect(inDialogLanguage(TITLES, 'en')).toBe('Where to keep the saves')
    })

    it('are in English for a language the shell does not know, or no language', () => {
        expect(inDialogLanguage(TITLES, 'de')).toBe('Where to keep the saves')
        expect(inDialogLanguage(TITLES, 'toString')).toBe('Where to keep the saves')
        expect(inDialogLanguage(TITLES, null)).toBe('Where to keep the saves')
    })
})
