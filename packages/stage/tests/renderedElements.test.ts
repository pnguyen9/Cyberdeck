import { describe, expect, it } from 'vitest'
import { renderedElements } from '../src/shared/renderedElements'

/** Stand-ins for the kinds of elements, without a page to make real ones. */
class FakeElement {
    readonly tagName: string = 'DIV'
}
class FakeButton extends FakeElement {
    override readonly tagName = 'BUTTON'
}
const ELEMENT = FakeElement as unknown as abstract new () => Element
const BUTTON = FakeButton as unknown as abstract new () => Element

describe('rendered elements', () => {
    it('keeps each element rendered by its key, and lets it go with the element', () => {
        const elements = renderedElements(ELEMENT)
        const first = new FakeElement()

        elements.keep('first', first)
        expect(elements.get('first')).toBe(first)
        elements.keep('first', null)
        expect(elements.get('first')).toBeUndefined()
    })

    it('keeps only elements of its kind', () => {
        const buttons = renderedElements(BUTTON)

        buttons.keep('plain', new FakeElement())
        buttons.keep('button', new FakeButton())
        expect(buttons.get('plain')).toBeUndefined()
        expect(buttons.get('button')).toBeInstanceOf(FakeButton)
    })
})
