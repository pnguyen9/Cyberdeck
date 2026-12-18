import { describe, expect, it } from 'vitest'
import { fullScreenParagraphs } from '../src/player/fullScreenParagraphs'
import { textRuns } from '../src/shared/textRuns'

const PAGES = [
    { id: 'first', speaker: 'Ana', speakerClasses: ['author-ana'], speakerColor: '#ff0000', text: 'Hello.', styles: [] },
    { id: 'second', speaker: null, text: 'Goodbye.', styles: [] },
]

describe('full-screen text', () => {
    it('shows the earlier pages whole and types only the last one', () => {
        const paragraphs = fullScreenParagraphs(PAGES, 4)

        expect(paragraphs.map(paragraph => paragraph.runs)).toEqual([textRuns('Hello.', 6, []), textRuns('Goodbye.', 4, [])])
    })

    it('gives each speaker their plate\'s classes and colour', () => {
        const [first, second] = fullScreenParagraphs(PAGES, 0)

        expect(first).toMatchObject({ id: 'first', speaker: 'Ana', speakerClasses: ['author-ana'], speakerStyle: { color: '#ff0000' } })
        expect(second).toMatchObject({ id: 'second', speaker: null, speakerClasses: [], speakerStyle: undefined })
    })
})
