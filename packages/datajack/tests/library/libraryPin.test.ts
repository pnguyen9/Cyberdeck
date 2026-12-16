import { describe, expect, it } from 'vitest'
import { useLibraryPin } from '../../src/library/useLibraryPin'

describe('the library\'s PIN button', () => {
    it('knows whether the profile has a PIN, and reads it again once the dialog is done', () => {
        let isLocked = false
        const openDialogs: ((said: string | null) => void)[] = []
        const told: (string | null)[] = []
        const pin = useLibraryPin({
            isLocked: () => isLocked,
            managePin: then => openDialogs.push(then),
            tell: said => told.push(said),
        })

        expect(pin.hasPin.value).toBe(false)
        pin.choosePin()
        expect(told).toEqual([])
        isLocked = true
        expect(pin.hasPin.value).toBe(false)

        openDialogs[0]?.('PIN set.')
        expect(pin.hasPin.value).toBe(true)
        expect(told).toEqual(['PIN set.'])
    })

    it('starts from a PIN the profile already has', () => {
        const pin = useLibraryPin({ isLocked: () => true, managePin: () => undefined, tell: () => undefined })

        expect(pin.hasPin.value).toBe(true)
    })
})
