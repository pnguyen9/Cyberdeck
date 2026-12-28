import { describe, expect, it } from 'vitest'
import { storyLocale } from '../src/i18n/locale'
import { messagesIn } from '../src/i18n/messages'

describe("the game's own words", () => {
    it('follow the language of the game, whoever plays it', () => {
        expect(storyLocale({ locale: 'fr' }, 'en')).toBe('fr')
        expect(storyLocale({ locale: 'fr-CA' }, 'en')).toBe('fr')
        expect(storyLocale({ locale: 'en-GB' }, 'fr')).toBe('en')
    })

    it("are the interface's for a game in a language the applications do not speak", () => {
        expect(storyLocale({ locale: 'de' }, 'fr')).toBe('fr')
        expect(storyLocale({ locale: '' }, 'en')).toBe('en')
    })

    it('end a French game in French, with its typography', () => {
        const french = messagesIn(storyLocale({ locale: 'fr' }, 'en')).story

        expect(french.theEnd).toBe('Fin.')
        expect(french.endingsReached({ reached: 1, total: 3 })).toBe('Fins atteintes\u00a0: 1 sur 3')
        expect(messagesIn('en').story.endingsReached({ reached: 1, total: 3 })).toBe('Endings reached: 1 of 3')
    })
})
