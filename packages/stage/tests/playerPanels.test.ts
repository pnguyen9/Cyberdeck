import { describe, expect, it } from 'vitest'
import { usePanels } from '../src/player/usePanels'

describe('the player\'s panels', () => {
    it('opens one panel at a time and closes it', () => {
        const panels = usePanels()

        panels.open('log')
        panels.open('settings')
        expect(panels.openPanel.value).toBe('settings')
        panels.close()
        expect(panels.openPanel.value).toBe('none')
    })

    it('shows and hides the state of the story apart from the panels', () => {
        const panels = usePanels()

        panels.toggleState()
        panels.open('journal')
        expect(panels.isStateShown.value).toBe(true)
        panels.toggleState()
        expect(panels.isStateShown.value).toBe(false)
        panels.toggleState()
        panels.hideState()
        expect(panels.isStateShown.value).toBe(false)
    })
})
