import { describe, expect, it } from 'vitest'
import { stepFocus } from '../src/app/useDialogFocus'

describe('stepping the focus through a list', () => {
    /** Elements that note which of them was focused. */
    function fakeList(count: number) {
        const focusedNames: string[] = []
        const elements = Array.from({ length: count }, (_, index) => ({
            focus: () => focusedNames.push(`item ${String(index)}`),
            scrollIntoView: () => {},
        }) as unknown as HTMLElement)

        return { elements, focusedNames }
    }

    it('enters the list where asked while none of it has the focus', () => {
        const { elements, focusedNames } = fakeList(3)

        stepFocus(elements, null, { step: 1, enteringIndex: 2, wraps: true })
        expect(focusedNames).toEqual(['item 2'])
    })

    it('moves from the element focused, going on from the other end or stopping at the end', () => {
        const { elements, focusedNames } = fakeList(3)

        stepFocus(elements, elements[2] ?? null, { step: 1, enteringIndex: 0, wraps: true })
        stepFocus(elements, elements[2] ?? null, { step: 1, enteringIndex: 0, wraps: false })
        stepFocus(elements, elements[0] ?? null, { step: -1, enteringIndex: 0, wraps: false })
        expect(focusedNames).toEqual(['item 0', 'item 2', 'item 0'])
    })
})
