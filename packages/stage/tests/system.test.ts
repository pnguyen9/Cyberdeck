import { describe, expect, it } from 'vitest'
import { operatingSystemOf } from '../src/app/system'
import { localeOfChoice, systemLocale } from '../src/i18n/locale'

describe('the system the application runs on', () => {
    it('is told by the browser\'s user agent', () => {
        expect([
            operatingSystemOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15'),
            operatingSystemOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'),
            operatingSystemOf('Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0'),
        ]).toEqual(['mac', 'windows', 'other'])
    })

    it('speaks the first of its languages we speak, English otherwise', () => {
        expect([systemLocale(['de-DE', 'fr-CA', 'en']), systemLocale(['de']), systemLocale([])]).toEqual(['fr', 'en', 'en'])
    })

    it('reads its languages only when the system\'s are chosen, and each time', () => {
        let languages = ['fr']
        const systemLanguages = () => languages

        expect([localeOfChoice('en', systemLanguages), localeOfChoice('system', systemLanguages)]).toEqual(['en', 'fr'])
        languages = ['en-GB']
        expect(localeOfChoice('system', systemLanguages)).toBe('en')
    })
})
