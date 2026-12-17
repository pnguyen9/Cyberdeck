import { describe, expect, it } from 'vitest'
import { averageColour, contrastRatio, isBright, luminance, mixColours, readableOver, READABLE_CONTRAST, typedColour } from '../src/look/colours'

describe('a colour typed', () => {
    it('takes six hexadecimal digits, with or without its #, in lower case', () => {
        expect(typedColour(' #AbCdEf ')).toBe('#abcdef')
        expect(typedColour('12ab34')).toBe('#12ab34')
    })

    it('is no colour while it is anything else', () => {
        expect(['', '#', '#abc', '#abcdeg', '##abcdef', 'abcdef0'].map(typedColour)).toEqual([null, null, null, null, null, null])
    })
})

describe('colours mixed', () => {
    it('go the given part of the way from one colour to the other', () => {
        expect(mixColours('#000000', '#ffffff', 0)).toBe('#000000')
        expect(mixColours('#000000', '#ffffff', 1)).toBe('#ffffff')
        expect(mixColours('#000000', '#ffffff', 0.5)).toBe('#808080')
        expect(mixColours('#ff0000', '#0000ff', 0.25)).toBe('#bf0040')
    })

    it('average to the colour a gradient gives at a glance', () => {
        expect(averageColour(['#000000', '#ffffff'])).toBe('#808080')
        expect(averageColour(['#ff0000', '#00ff00', '#0000ff', '#000000'])).toBe('#404040')
        expect(averageColour(['#123456'])).toBe('#123456')
    })
})

describe('contrast', () => {
    it('runs from black to white as WCAG measures it', () => {
        expect(luminance('#000000')).toBe(0)
        expect(luminance('#ffffff')).toBeCloseTo(1)
        expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21)
        expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21)
        expect(contrastRatio('#777777', '#777777')).toBe(1)
    })

    it('calls a colour bright when black text stands out more on it than white text', () => {
        expect(isBright('#ffffff')).toBe(true)
        expect(isBright('#ffe066')).toBe(true)
        expect(isBright('#000000')).toBe(false)
        expect(isBright('#0b2545')).toBe(false)
    })

    it('darkens or lightens a colour until it reads over its ground', () => {
        expect(readableOver('#f28b82', '#0b0d12')).toBe('#f28b82')
        const onPaper = readableOver('#fbbf24', '#ffffff')

        expect(onPaper).not.toBe('#fbbf24')
        expect(isBright(onPaper)).toBe(false)
        expect(contrastRatio(onPaper, '#ffffff')).toBeGreaterThanOrEqual(READABLE_CONTRAST)
        expect(contrastRatio(readableOver('#1a1a1a', '#000000'), '#000000')).toBeGreaterThanOrEqual(READABLE_CONTRAST)
    })
})
