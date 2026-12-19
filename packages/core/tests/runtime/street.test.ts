import { describe, expect, it } from 'vitest'
import { exportText, playerFormatVersion, unusedNames, valuePicturesOf, type StoredChoice } from '../../src/index'
import { readChoiceHeading } from '../../src/importer/readControl'
import { storyFromText } from './storyFromText'

const STREET = [
    '[choice: Visit as a street of shopfront, buttons stay]',
    '> The chandler’s = Chandler',
    '> The well = Well',
    'Done.',
]

function streetOf(lines: string[]): { choice: StoredChoice; story: ReturnType<typeof storyFromText> } {
    const story = storyFromText(lines)
    const choice = story.chapters.flatMap(chapter => chapter.nodes).find(node => node.type === 'choice')

    if (choice === undefined) {
        throw new Error('No choice in the story')
    }
    return { choice, story }
}

describe('a choice shown as a street', () => {
    it('reads `as a street of` after the decision, before `, buttons stay`', () => {
        expect(readChoiceHeading('Visit as a street of shopfront')).toEqual({ decision: 'Visit', timeLimitMs: null, below: false, street: 'shopfront' })
        expect(readChoiceHeading('Visit as a street of old shop, buttons stay'))
            .toEqual({ decision: 'Visit', timeLimitMs: null, below: false, buttonsStay: true, street: 'old shop' })
        expect(readChoiceHeading('Visit as a street')).toEqual({ decision: 'Visit', timeLimitMs: null, below: false, street: '' })
        expect(readChoiceHeading('Streets')).toEqual({ decision: 'Streets', timeLimitMs: null, below: false })
    })

    it('names a character whose pictures, one per value, are the buildings', () => {
        const { choice, story } = streetOf(STREET)
        const shopfront = story.project.characters.find(character => character.id === choice.streetCharacterId)

        expect(shopfront?.name).toBe('shopfront')
        expect(shopfront?.expressions.map(expression => expression.name)).toEqual(['Chandler', 'Well'])
        expect(valuePicturesOf(choice, story.project.characters).map(({ expression }) => expression.name)).toEqual(['Chandler', 'Well'])
        expect(unusedNames(story.project, story.chapters).some(unused => unused.name === 'shopfront')).toBe(false)
    })

    it('is written back as written, and needs Datajack 3.13', () => {
        const { story } = streetOf(STREET)

        expect(exportText(story.project, story.chapters, { declareDecisions: true })).toContain('[choice: Visit as a street of shopfront, buttons stay]')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
    })

    it('leaves a plain choice as it was', () => {
        const { choice } = streetOf(['[choice: Visit]', '> The well = Well', 'Done.'])

        expect(choice.streetCharacterId).toBeUndefined()
    })
})
