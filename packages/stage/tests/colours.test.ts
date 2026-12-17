import { describe, expect, it } from 'vitest'
import { typedColour } from '../src/look/colours'

describe('a colour typed', () => {
    it('takes six hexadecimal digits, with or without its #, in lower case', () => {
        expect(typedColour(' #AbCdEf ')).toBe('#abcdef')
        expect(typedColour('12ab34')).toBe('#12ab34')
    })

    it('is no colour while it is anything else', () => {
        expect(['', '#', '#abc', '#abcdeg', '##abcdef', 'abcdef0'].map(typedColour)).toEqual([null, null, null, null, null, null])
    })
})
