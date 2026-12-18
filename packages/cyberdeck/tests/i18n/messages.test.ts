import { LOCALES } from '@cyberdeck/stage/locales'
import { describe, expect, it } from 'vitest'
import { inEveryLanguage } from '../../src/i18n/messages'

describe('inEveryLanguage', () => {
    it('makes the value of each language of the editor, by its code', () => {
        expect(inEveryLanguage(locale => `made in ${locale}`)).toEqual(Object.fromEntries(LOCALES.map(locale => [locale, `made in ${locale}`])))
    })
})
