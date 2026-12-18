import { describe, expect, it } from 'vitest'
import { useLibraryPin } from '../../src/library/useLibraryPin'
import type { PinOutcome } from '../../src/model/profileReports'

describe('the library\'s PIN button', () => {
    it('knows whether the profile has a PIN, and reads it again once the dialog is done', () => {
        let isLocked = false
        const openDialogs: ((outcome: PinOutcome | null) => void)[] = []
        const told: (PinOutcome | null)[] = []
        const outcome: PinOutcome = { kind: 'pinSet', profileName: 'Sam' }
        const pin = useLibraryPin({
            isLocked: () => isLocked,
            managePin: then => openDialogs.push(then),
            tell: told.push.bind(told),
        })

        expect(pin.hasPin.value).toBe(false)
        pin.choosePin()
        expect(told).toEqual([])
        isLocked = true
        expect(pin.hasPin.value).toBe(false)

        openDialogs[0]?.(outcome)
        expect(pin.hasPin.value).toBe(true)
        expect(told).toEqual([outcome])
    })

    it('starts from a PIN the profile already has', () => {
        const pin = useLibraryPin({ isLocked: () => true, managePin: () => undefined, tell: () => undefined })

        expect(pin.hasPin.value).toBe(true)
    })
})
