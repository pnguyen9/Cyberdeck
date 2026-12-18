import { createFakeTimers, inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref, watchEffect } from 'vue'
import { messagesIn } from '../../src/i18n/messages'
import { pinWaitSentence } from '../../src/i18n/profileSentences'
import type { PinPurpose } from '../../src/profiles/pinAsk'
import { browserPinHasher } from '../../src/platform/browserPinHasher'
import { PIN_LENGTH, TRIES_BEFORE_WAIT, WAIT_SECONDS, type ProfileLocks } from '../../src/model/profileLocks'
import type { PinOutcome } from '../../src/model/profileReports'
import { createProfileLocks } from '../../src/profiles/profileLocks'
import { usePinDialog } from '../../src/profiles/usePinDialog'
import { memoryStorage } from '../memoryStorage'

afterEach(stopScopes)

const SAM = { id: 'sam', name: 'Sam' }
const text = messagesIn('en').pin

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
    const given: (PinOutcome | null)[] = []
    const language = ref<'en' | 'fr'>('en')
    const dialog = inScope(() => usePinDialog({
        locks,
        profile: SAM,
        purpose,
        messages: () => messagesIn(language.value).pin,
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
        done: outcome => given.push(outcome),
    }))

    return { dialog, asked, given, language }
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
        expect(dialog.hint.value).toBe(text.toPlay({ profileName: 'Sam' }))
        expect(dialog.fieldLabel.value).toBe(text.pin)
        expect(dialog.forgotText.value).toBe(text.forgotWeb)
        await typed(dialog, '9999')
        expect(dialog.errorMessage.value).toBe(text.wrong({ triesLeft: TRIES_BEFORE_WAIT - 1, waitSeconds: WAIT_SECONDS[0] }))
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
        expect(dialog.waitMessage.value).toBe(pinWaitSentence(text, 30))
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
        const { dialog, given, language } = dialogFor(locks, timers, 'manage')

        expect(dialog.hint.value).toBe(text.choose({ digits: PIN_LENGTH, profileName: 'Sam' }))
        expect(dialog.forgotText.value).toBeNull()
        await typed(dialog, '1234')
        expect(dialog.step.value).toBe('repeat')
        await typed(dialog, '4321')
        expect(dialog.errorMessage.value).toBe(text.differ)
        language.value = 'fr'
        expect(dialog.errorMessage.value).toBe(messagesIn('fr').pin.differ)
        language.value = 'en'
        expect(dialog.step.value).toBe('new')
        await typed(dialog, '1234')
        await typed(dialog, '1234')
        expect(given).toEqual([{ kind: 'pinSet', profileName: 'Sam' }])
        expect(await locks.check(SAM.id, '1234')).toEqual({ outcome: 'right' })
    })

    it('changes or removes a PIN set, once the current one is entered', async () => {
        const { timers, locks, ready } = lockedSam('1234')

        await ready
        const changing = dialogFor(locks, timers, 'manage')

        expect(changing.dialog.step.value).toBe('choice')
        changing.dialog.begin('change')
        expect(changing.dialog.hint.value).toBe(text.toChange)
        expect(changing.dialog.fieldLabel.value).toBe(text.currentPin)
        await typed(changing.dialog, '1234')
        await typed(changing.dialog, '5678')
        await typed(changing.dialog, '5678')
        expect(changing.given).toEqual([{ kind: 'pinChanged', profileName: 'Sam' }])

        const removing = dialogFor(locks, timers, 'manage')

        removing.dialog.begin('remove')
        await typed(removing.dialog, '5678')
        expect(removing.given).toEqual([{ kind: 'pinRemoved', profileName: 'Sam' }])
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
        expect(dialog.errorMessage.value).toBe(text.failed)
        await typed(dialog, '1234')
        expect(dialog.errorMessage.value).toBe(text.failed)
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
        expect(dialog.errorMessage.value).toBe(text.failed)
        dialog.close()
        expect(asked).toContain('close')
    })
})
