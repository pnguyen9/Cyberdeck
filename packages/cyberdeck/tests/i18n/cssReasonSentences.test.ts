import { checkAuthorCss } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { cssReasonText } from '../../src/i18n/cssReasonSentences'

const CHECKED = checkAuthorCss('.a { display: block; font-size: 3em; padding: 2em } .b { letter-spacing: 1rem }')

describe('cssReasonText', () => {
    it('words each reason in English, with the values it depends on', () => {
        expect(CHECKED.dropped.map(entry => cssReasonText(entry.why, 'en'))).toEqual([
            'text stays in its line: display is inline or inline-block',
            'font-size in em or %, at most 1.5em, for the text to fit the box',
            'padding in em or px, at most 0.25em, for the text to fit its line',
            'letter-spacing in em or px, for the pages to be cut to fit',
        ])
    })

    it('words each reason in French', () => {
        expect(CHECKED.dropped.map(entry => cssReasonText(entry.why, 'fr'))).toEqual([
            'le texte doit rester dans sa ligne\u00a0: display vaut inline ou inline-block',
            'font-size en em ou en %, 1.5em au plus, pour que le texte tienne dans la zone de texte',
            'padding en em ou en px, 0.25em au plus, pour que le texte tienne dans sa ligne',
            'letter-spacing en em ou en px, pour que les pages soient découpées à la bonne longueur',
        ])
    })
})
