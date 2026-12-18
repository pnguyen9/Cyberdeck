import { describe, expect, it } from 'vitest'
import { listText, shortListText } from '../src/i18n/listText'

describe('lists in a sentence', () => {
    it('end with « et » in French and "and" in English, without a comma before it', () => {
        expect(listText(['Marie', 'Jules', 'Theo'], 'fr')).toBe('Marie, Jules et Theo')
        expect(listText(['Marie', 'Jules', 'Theo'], 'en')).toBe('Marie, Jules and Theo')
    })

    it('give a single name as it is', () => {
        expect(listText(['Marie'], 'en')).toBe('Marie')
    })
})

describe('values listed after a label', () => {
    it('are separated by commas alone, in French and in English', () => {
        expect(shortListText(['Accept', 'Refuse', 'Wait'], 'fr')).toBe('Accept, Refuse, Wait')
        expect(shortListText(['Accept', 'Refuse', 'Wait'], 'en')).toBe('Accept, Refuse, Wait')
        expect(shortListText(['Accept', 'Refuse'], 'en')).toBe('Accept, Refuse')
    })
})
