import { describe, expect, it } from 'vitest'
import { paginate, splitSentences } from '../src/index'
import { monospaceLayout } from './monospaceLayout'

/** The pages of a text, trimmed, to read expectations more easily than offsets. */
const pagesOf = (text: string, locale: string, layout = monospaceLayout) =>
    paginate(text, layout, locale).map(range => text.slice(range.start, range.end).trim())

describe('pages break where the text pauses', () => {
    it('end at a sentence end rather than inside the next sentence, too long for a page', () => {
        const text = 'It is late. Bryn has come with her sword and shield, and Garran, the old sergeant who trained her, with his war-axe.'

        expect(pagesOf(text, 'en')).toEqual([
            'It is late.',
            'Bryn has come with her sword and shield, and Garran,',
            'the old sergeant who trained her, with his war-axe.',
        ])
    })

    it('in a sentence too long for a page, end at a semicolon rather than at a later comma', () => {
        const text = 'Each wears: Wren, a knife and a coat; Bryn, a sword and mail; Garran, an axe and a jerkin; Corin, a lamp and a cloak.'

        expect(pagesOf(text, 'en')).toEqual([
            'Each wears: Wren, a knife and a coat; Bryn, a sword and mail;',
            'Garran, an axe and a jerkin; Corin, a lamp and a cloak.',
        ])
    })

    it('end at the last word that fits where no pause comes once the page is half full', () => {
        const text = 'The long corridor stretches far beyond the light of the candle and nobody in the party can tell where it ends.'

        expect(pagesOf(text, 'en')).toEqual([
            'The long corridor stretches far beyond the light of the candle and nobody in',
            'the party can tell where it ends.',
        ])
    })

    it('end at a sentence end in French too, a non-breaking space before its mark', () => {
        const text = 'Il ouvre la porte\u00a0! Bryn, la plus jeune du guet, entre avec son épée et son bouclier, et Garran la suit de près.'

        expect(pagesOf(text, 'fr')).toEqual([
            'Il ouvre la porte\u00a0!',
            'Bryn, la plus jeune du guet, entre avec son épée et son bouclier,',
            'et Garran la suit de près.',
        ])
    })

    it('keep a quotation in « … » whole on the next page rather than break inside it', () => {
        const text = 'Des mots sont gravés dans le mur de pierre\u00a0: «\u00a0Nous luisons, et nous raccourcissons à la tâche.\u00a0» Dessous, une marque.'

        expect(pagesOf(text, 'fr')).toEqual([
            'Des mots sont gravés dans le mur de pierre\u00a0:',
            '«\u00a0Nous luisons, et nous raccourcissons à la tâche.\u00a0» Dessous, une marque.',
        ])
    })

    it('never start a page with the mark after a non-breaking space, nor end one after an opening guillemet', () => {
        const text = 'Qui va là\u00a0? Personne\u00a0! Pourtant la porte s’ouvre\u00a0; il entre\u00a0: «\u00a0Holà\u00a0!\u00a0»'
        const pages = pagesOf(text, 'fr', { ...monospaceLayout, lineWidth: 12, maxLines: 1 })

        expect(pages.join(' ')).toBe(text)
        expect(pages.some(page => /^[!?:;»]/.test(page) || page.endsWith('«'))).toBe(false)
    })
})

describe('splitSentences after a quotation', () => {
    it('gives a closing guillemet behind a non-breaking space back to the sentence it closes', () => {
        const text = 'Il dit\u00a0: «\u00a0Restez là.\u00a0» Puis il part.'

        expect(splitSentences(text, 'fr').map(range => text.slice(range.start, range.end))).toEqual(
            ['Il dit\u00a0: «\u00a0Restez là.\u00a0» ', 'Puis il part.'],
        )
    })

    it('keeps the speech tag after it in the same sentence', () => {
        const text = '«\u00a0Viens ici\u00a0!\u00a0» dit-elle. Il obéit.'

        expect(splitSentences(text, 'fr').map(range => text.slice(range.start, range.end))).toEqual(
            ['«\u00a0Viens ici\u00a0!\u00a0» dit-elle. ', 'Il obéit.'],
        )
    })
})
