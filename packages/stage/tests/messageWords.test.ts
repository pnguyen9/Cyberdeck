import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { messagesOf } from '../src/i18n/compiledMessages'
import type { Locale } from '../src/i18n/locale'
import { aroundValue, code, optionalWordsFor, styledMessage, wordsFor, wordsForCode } from '../src/i18n/messageWords'

describe('wordsFor', () => {
    it('gives the words of a code, and the code itself for a key that is no own property', () => {
        const words: Readonly<Record<string, string>> = { refused: 'Refused' }

        expect(wordsFor(words, 'refused')).toBe('Refused')
        expect(wordsFor(words, 'toString')).toBe('toString')
    })

    it('gives nothing, when asked for words that may be missing, for a key that is no own property', () => {
        const words: Readonly<Record<string, string>> = { refused: 'Refused' }

        expect(optionalWordsFor(words, 'refused')).toBe('Refused')
        expect(optionalWordsFor(words, 'toString')).toBeUndefined()
    })
})

describe('wordsForCode', () => {
    it('reads a code under the compiled key, its first letter in lower case, and gives nothing for a code not named', () => {
        const keys: Readonly<Record<string, string>> = { arrowUp: 'Up arrow', space: 'Space' }

        expect(wordsForCode(keys, 'ArrowUp')).toBe('Up arrow')
        expect(wordsForCode(keys, 'Space')).toBe('Space')
        expect(wordsForCode(keys, 'KeyQ')).toBeUndefined()
        expect(wordsForCode(keys, 'ValueOf')).toBeUndefined()
    })
})

describe('styledMessage', () => {
    const hint = ({ game, save }: Readonly<Record<'game' | 'save', string>>) => `or drop a game (${game} file) or a save (${save} file)`

    it('cuts a message around its values, each with its look, in the order the language places them', () => {
        expect(styledMessage(hint, { game: code('.zip'), save: code('.sav') })).toEqual({
            runs: [
                { before: 'or drop a game (', value: '.zip', look: 'code' },
                { before: ' file) or a save (', value: '.sav', look: 'code' },
            ],
            after: ' file)',
        })
        expect(styledMessage(({ first, second }) => `${second} puis ${first}.`, { first: code('un'), second: code('deux') }).runs.map((run) => run.value))
            .toEqual(['deux', 'un'])
    })

    it('keeps the whole message after the values when a language leaves them out', () => {
        expect(styledMessage(() => 'No value here', { first: code('one') })).toEqual({ runs: [], after: 'No value here' })
    })
})

describe('aroundValue', () => {
    it('gives the words before and after the one value, for a view drawing the value itself', () => {
        expect(aroundValue(({ license }: Readonly<Record<'license', string>>) => `Under the ${license}. Share it.`, 'license'))
            .toEqual({ before: 'Under the ', after: '. Share it.' })
        expect(aroundValue(({ license }: Readonly<Record<'license', string>>) => `${license} applies`, 'license')).toEqual({ before: '', after: ' applies' })
    })
})

describe('messagesOf', () => {
    const compiled = messagesOf({ en: { messages: { title: 'Library' } }, fr: { messages: { title: 'Bibliothèque' } } })

    it('gives the messages of the language chosen, following it as it changes', () => {
        const locale = ref<Locale>('en')
        const messages = compiled.useMessages(locale)

        expect(messages.value.title).toBe('Library')
        locale.value = 'fr'
        expect(messages.value.title).toBe('Bibliothèque')
    })

    it('gives the messages of a language, for code outside a component', () => {
        expect(compiled.messagesIn('fr').title).toBe('Bibliothèque')
    })
})
