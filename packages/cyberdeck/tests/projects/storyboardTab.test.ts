import { afterEach, describe, expect, it } from 'vitest'
import { stopScopes } from '@cyberdeck/stage/testing'
import { storyboardOver } from './storyboardHarness'

afterEach(stopScopes)

const PAGES = '# One\nOne.\n\nTwo.\n\nThree.'

const press = (key: string, modifiers: { ctrlKey?: boolean; shiftKey?: boolean } = {}) =>
    ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...modifiers })

describe('storyboard tab', () => {
    it('runs the board\'s action of the keys pressed, Shift extending the selection', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { board, pressKey } = storyboard

        expect(pressKey(press('ArrowRight'))).toBe(true)
        expect(board.focusedId.value).toBe(storyboard.idOf('One.'))
        expect(pressKey(press('ArrowRight', { shiftKey: true }))).toBe(true)
        expect(board.shownSelection.value.ids).toEqual(['One.', 'Two.'].map(storyboard.idOf))
        expect(pressKey(press('a', { ctrlKey: true }))).toBe(true)
        expect(board.shownSelection.value.ids).toHaveLength(3)
    })

    it('leaves to the page the keys of no action and those opening the shortcuts', async () => {
        const { board, pressKey } = await storyboardOver(PAGES)

        expect(pressKey(press('q'))).toBe(false)
        expect(pressKey(press('?'))).toBe(false)
        expect(board.focusedId.value).toBeNull()
    })
})
