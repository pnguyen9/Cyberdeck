import { createFakeTimers, inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, watchEffect } from 'vue'
import { pinMessages } from '../../src/i18n/pinMessages'
import type { PinPurpose } from '../../src/profiles/pinAsk'
import { browserPinHasher } from '../../src/platform/browserPinHasher'
import { TRIES_BEFORE_WAIT, type ProfileLocks } from '../../src/model/profileLocks'
import { createProfileLocks } from '../../src/profiles/profileLocks'
import { usePinDialog } from '../../src/profiles/usePinDialog'
import { memoryStorage } from '../memoryStorage'

afterEach(stopScopes)

const SAM = { id: 'sam', name: 'Sam' }

/** Sam's lock, with the PIN given if any, on the system's time the fake timers move. Few rounds, for speed. */
function lockedSam(pin: string | null) {
    const timers = createFakeTimers()
    const storage = memoryStorage()
    const locks = createProfileLocks(() => storage, { now: () => timers.clock.now(), hasher: browserPinHasher, iterations: 1000 })

    return { timers, storage, locks, ready: pin === null ? Promise.resolve() : locks.set(SAM.id, pin) }
}

/** The dialog for Sam, with what it asked of the screen and what it gave back. */
function dialogFor(locks: ProfileLocks, timers: ReturnType<typeof createFakeTimers>, purpose: PinPurpose, isDesktop = false) {
    const asked: string[] = []
    const given: (string | null)[] = []
    const dialog = inScope(() => usePinDialog({
        locks,
        profile: SAM,
        purpose,
        messages: () => pinMessages.en,
        now: () => timers.clock.now(),
        scheduler: timers.scheduler,
        isDesktop,
        operatingSystem: 'other',
        hasCoarsePointer: false,
        screen: {
            open: () => asked.push('open'),
            close: () => asked.push('close'),
            focusField: () => asked.push('focus'),
        },
        done: message => given.push(message),
    }))

    return { dialog, asked, given }
}

async function typed(dialog: ReturnType<typeof usePinDialog>, pin: string) {
    dialog.field.value = pin
    await dialog.submit()
}

describe('the PIN dialog', () => {
    it('opens the profile on the right PIN, and counts the tries left on a wrong one', async () => {
        const { timers, locks, ready } = lockedSam('1234')

        await ready
        const { dialog, asked, given } = dialogFor(locks, timers, 'enter')

        dialog.open()
        expect(asked[0]).toBe('open')
        expect(dialog.hint.value).toBe(pinMessages.en.toPlay('Sam'))
        expect(dialog.fieldLabel.value).toBe(pinMessages.en.pin)
        expect(dialog.forgotText.value).toBe(pinMessages.en.forgotWeb)
        await typed(dialog, '9999')
        expect(dialog.errorMessage.value).toBe(pinMessages.en.wrong(TRIES_BEFORE_WAIT - 1))
        expect(given).toEqual([])
        await typed(dialog, '1234')
        expect(given).toEqual([null])
    })

    it('keeps only digits, as many as a PIN has, and sends only a whole PIN', async () => {
        const { timers, locks } = lockedSam(null)
        const { dialog, given } = dialogFor(locks, timers, 'manage')

        dialog.field.value = '1a2b345'
        expect(dialog.entry.value).toBe('1234')
        expect(dialog.field.value).toBe('1234')
        dialog.eraseDigit()
        expect(dialog.canSubmit.value).toBe(false)
        await dialog.submit()
        expect(dialog.step.value).toBe('new')
        dialog.press('9')
        expect(dialog.entry.value).toBe('1239')
        expect(given).toEqual([])
    })

    it('draws the field again when a letter typed leaves the digits as they were', async () => {
        const { timers, locks } = lockedSam(null)
        const { dialog } = dialogFor(locks, timers, 'manage')
        const drawn: string[] = []

        inScope(() => watchEffect(() => drawn.push(dialog.field.value)))
        dialog.field.value = '12'
        await nextTick()
        dialog.field.value = '12a'
        await nextTick()
        expect(drawn).toEqual(['', '12', '12'])
    })

    it('makes the player wait after too many wrong PINs, then lets them try again', async () => {
        const { timers, locks, ready } = lockedSam('1234')

        await ready
        const { dialog } = dialogFor(locks, timers, 'confirm')

        dialog.open()

        for (let tryIndex = 0; tryIndex < TRIES_BEFORE_WAIT; tryIndex++) {
            await typed(dialog, '0000')
        }
        expect(dialog.waitMessage.value).toBe(pinMessages.en.wait(pinMessages.en.duration(30)))
        expect(dialog.countdown.value).toBe('0:30')
        expect(dialog.isBlocked.value).toBe(true)
        dialog.press('1')
        expect(dialog.entry.value).toBe('')
        await timers.pass(30_000)
        expect(dialog.waitEnds.value).toBeNull()
        expect(dialog.errorMessage.value).toBeNull()
    })

    it('sets a PIN chosen twice the same, and asks again when the two differ', async () => {
        const { timers, locks } = lockedSam(null)
        const { dialog, given } = dialogFor(locks, timers, 'manage')

        expect(dialog.hint.value).toBe(pinMessages.en.choose('Sam'))
        expect(dialog.forgotText.value).toBeNull()
        await typed(dialog, '1234')
        expect(dialog.step.value).toBe('repeat')
        await typed(dialog, '4321')
        expect(dialog.errorMessage.value).toBe(pinMessages.en.differ)
        expect(dialog.step.value).toBe('new')
        await typed(dialog, '1234')
        await typed(dialog, '1234')
        expect(given).toEqual([pinMessages.en.isSet('Sam')])
        expect(await locks.check(SAM.id, '1234')).toEqual({ outcome: 'right' })
    })

    it('changes or removes a PIN set, once the current one is entered', async () => {
        const { timers, locks, ready } = lockedSam('1234')

        await ready
        const changing = dialogFor(locks, timers, 'manage')

        expect(changing.dialog.step.value).toBe('choice')
        changing.dialog.begin('change')
        expect(changing.dialog.hint.value).toBe(pinMessages.en.toChange)
        expect(changing.dialog.fieldLabel.value).toBe(pinMessages.en.currentPin)
        await typed(changing.dialog, '1234')
        await typed(changing.dialog, '5678')
        await typed(changing.dialog, '5678')
        expect(changing.given).toEqual([pinMessages.en.changed('Sam')])

        const removing = dialogFor(locks, timers, 'manage')

        removing.dialog.begin('remove')
        await typed(removing.dialog, '5678')
        expect(removing.given).toEqual([pinMessages.en.removed('Sam')])
        expect(locks.isLocked(SAM.id)).toBe(false)
    })

    it('says the tries cannot be counted when storage refuses, and opens the profile once it keeps them again', async () => {
        const { timers, storage, locks, ready } = lockedSam('1234')

        await ready
        const setItem = storage.setItem.bind(storage)

        storage.setItem = () => {
            throw new DOMException('Full', 'QuotaExceededError')
        }
        const { dialog, given } = dialogFor(locks, timers, 'enter')

        await typed(dialog, '0000')
        expect(dialog.errorMessage.value).toBe(pinMessages.en.failed)
        await typed(dialog, '1234')
        expect(dialog.errorMessage.value).toBe(pinMessages.en.failed)
        expect(given).toEqual([])
        storage.setItem = setItem
        await typed(dialog, '1234')
        expect(given).toEqual([null])
    })

    it('stays open while the PIN is kept, and says so when it cannot be', async () => {
        const { timers } = lockedSam(null)
        const failing: ProfileLocks = {
            ...createProfileLocks(() => memoryStorage(), { now: () => 0, hasher: browserPinHasher, iterations: 1000 }),
            set: () => Promise.reject(new Error('full')),
        }
        const { dialog, asked } = dialogFor(failing, timers, 'manage', true)

        await typed(dialog, '1234')
        dialog.field.value = '1234'
        const keeping = dialog.submit()

        expect(dialog.isChecking.value).toBe(true)
        dialog.close()
        expect(asked).not.toContain('close')
        await keeping
        expect(dialog.errorMessage.value).toBe(pinMessages.en.failed)
        dialog.close()
        expect(asked).toContain('close')
    })
})
