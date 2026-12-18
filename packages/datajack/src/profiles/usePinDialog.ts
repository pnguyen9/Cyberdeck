import type { OperatingSystem, Scheduler } from '@cyberdeck/stage'
import { computed, customRef, nextTick, ref } from 'vue'
import type { Messages } from '../i18n/messages'
import { forgotPinOnDesktop, pinProblemSentence, pinWaitSentence } from '../i18n/profileSentences'
import type { PinPurpose } from './pinAsk'
import { PIN_LENGTH, type ProfileLocks } from '../model/profileLocks'
import type { PinOutcome, PinProblem } from '../model/profileReports'
import { usePinWait } from './pinWait'

/** The PIN dialog as drawn: shown over the screen, closed, and its field given the keyboard's focus. */
export interface PinScreen {
    open: () => void
    close: () => void
    focusField: () => void
}

/** The elements of the PIN dialog, once the view has drawn them. */
export interface PinScreenElements {
    dialog: () => HTMLDialogElement | null
    field: () => HTMLInputElement | null
}

/** Makes the PIN dialog's screen over the view's elements. */
export type PinScreenFactory = (elements: PinScreenElements) => PinScreen

export interface PinDialogDependencies {
    locks: ProfileLocks
    profile: { id: string; name: string }
    purpose: PinPurpose
    messages: () => Messages['pin']
    /** The system's time in milliseconds, the clock the locks keep their waits in. */
    now: () => number
    scheduler: Scheduler
    /** How Datajack runs, which says where a forgotten PIN is erased. */
    isDesktop: boolean
    operatingSystem: OperatingSystem
    /** A touch screen, whose system keyboard would cover the dialog's digits. */
    hasCoarsePointer: boolean
    screen: PinScreen
    /** The right PIN entered, or the PIN set, changed or removed, with what to tell the player. */
    done: (outcome: PinOutcome | null) => void
}

export type PinStep = 'choice' | 'current' | 'new' | 'repeat'

/**
 * The PIN of a profile, entered to open the profile or to let an action on its data go on, or
 * chosen, changed or removed: the step reached, the digits typed, the hint and the problem worded,
 * and the wait after too many wrong PINs.
 */
export function usePinDialog(dependencies: PinDialogDependencies) {
    const { locks, profile, purpose, messages, screen, done } = dependencies
    const wasLocked = locks.isLocked(profile.id)
    /** Managing a PIN already set starts with a choice: change it, or remove it. */
    const step = ref<PinStep>(purpose !== 'manage' ? 'current' : wasLocked ? 'choice' : 'new')
    const intent = ref<'change' | 'remove'>('change')
    const entry = ref('')
    const chosen = ref('')
    const problem = ref<PinProblem | null>(null)
    /** While the PIN is hashed or kept: nothing else is done, not even closing. */
    const isChecking = ref(false)

    /** While too many wrong PINs make the player wait, the seconds left. */
    const wait = usePinWait({
        waitUntil: () => locks.waitUntil(profile.id),
        now: dependencies.now,
        scheduler: dependencies.scheduler,
        ended: () => {
            problem.value = null
            void focusField()
        },
    })
    const { waitEnds, countdown } = wait
    const isBlocked = computed(() => isChecking.value || waitEnds.value !== null)
    const canSubmit = computed(() => !isBlocked.value && entry.value.length === PIN_LENGTH)

    const errorMessage = computed(() => problem.value === null ? null : pinProblemSentence(messages(), problem.value))
    const title = computed(() => messages().pinOf({ profileName: profile.name }))
    const hint = computed(() => {
        switch (step.value) {
            case 'choice':
                return messages().manageHint({ profileName: profile.name })
            case 'new':
                return messages().choose({ digits: PIN_LENGTH, profileName: profile.name })
            case 'repeat':
                return messages().repeat({ digits: PIN_LENGTH })
            case 'current':
                return purpose === 'enter' ? messages().toPlay({ profileName: profile.name })
                    : purpose === 'confirm' ? messages().toConfirm({ profileName: profile.name })
                        : intent.value === 'change' ? messages().toChange : messages().toRemove
        }
    })
    const fieldLabel = computed(() => step.value === 'new' ? messages().newPin
        : step.value === 'repeat' ? messages().repeatPin
            : purpose === 'manage' ? messages().currentPin : messages().pin)
    /** The whole wait, said once to screen readers. The ticking countdown is only seen. */
    const waitMessage = computed(() => pinWaitSentence(messages(), wait.waitSeconds.value))
    /** What to do about a forgotten PIN. Null while managing it: whoever manages it knows it. */
    const forgotText = computed(() => purpose === 'manage' ? null
        : dependencies.isDesktop ? forgotPinOnDesktop(messages(), dependencies.operatingSystem) : messages().forgotWeb)
    /** On a touch screen the field opens no system keyboard: the dialog's digits are typed instead. */
    const inputMode = dependencies.hasCoarsePointer ? 'none' as const : 'numeric' as const

    async function focusField() {
        await nextTick()
        screen.focusField()
    }

    /** The dialog shown, counting down the wait the profile has already. */
    function open() {
        screen.open()
        wait.begin()
        void focusField()
    }

    function begin(chosenIntent: 'change' | 'remove') {
        intent.value = chosenIntent
        step.value = 'current'
        void focusField()
    }

    /** Only digits are kept, as many as a PIN has. */
    function type(value: string) {
        entry.value = value.replace(/[^0-9]/g, '').slice(0, PIN_LENGTH)
    }

    /**
     * The field's text, for `v-model`: the digits typed. Writing it keeps the digits only and is told
     * even when they stay the same, so that a field showing a letter just typed is drawn again without
     * it. Through `v-model`, a character an input method composes is written once it is whole.
     */
    const field = customRef<string>((track, trigger) => ({
        get: () => {
            track()
            return entry.value
        },
        set: value => {
            type(value)
            trigger()
        },
    }))

    function press(digit: string) {
        if (!isBlocked.value) {
            type(entry.value + digit)
            void focusField()
        }
    }

    function eraseDigit() {
        entry.value = entry.value.slice(0, -1)
    }

    /** Closing waits while the PIN is hashed or kept. */
    function close() {
        if (!isChecking.value) {
            screen.close()
        }
    }

    /**
     * Runs what reads or keeps the PIN, with the field disabled meanwhile, then gives the field the
     * focus back. When storage is full or blocked, or hashing is missing, the dialog says so and does
     * not hang.
     */
    async function guarded(work: () => Promise<void>) {
        isChecking.value = true

        try {
            await work()
        } catch {
            problem.value = { kind: 'failed' }
        } finally {
            isChecking.value = false
        }
        return focusField()
    }

    async function checkCurrent(pin: string) {
        const result = await locks.check(profile.id, pin)

        if (result.outcome === 'wrong') {
            problem.value = { kind: 'wrong', triesLeft: result.triesLeft }
            return
        }

        if (result.outcome === 'wait') {
            wait.start(result.until)
            return
        }

        if (purpose !== 'manage') {
            done(null)
        } else if (intent.value === 'remove') {
            locks.remove(profile.id)
            done({ kind: 'pinRemoved', profileName: profile.name })
        } else {
            step.value = 'new'
        }
    }

    function submit() {
        if (!canSubmit.value) {
            return
        }
        const pin = entry.value

        entry.value = ''
        problem.value = null

        switch (step.value) {
            case 'current':
                return guarded(() => checkCurrent(pin))
            case 'new':
                chosen.value = pin
                step.value = 'repeat'
                return focusField()
            case 'repeat':
                if (pin !== chosen.value) {
                    problem.value = { kind: 'differ' }
                    step.value = 'new'
                    return focusField()
                }
                return guarded(async () => {
                    await locks.set(profile.id, pin)
                    done({ kind: wasLocked ? 'pinChanged' : 'pinSet', profileName: profile.name })
                })
            case 'choice':
                return
        }
    }

    return {
        step,
        entry,
        field,
        errorMessage,
        isChecking,
        isBlocked,
        canSubmit,
        waitEnds,
        countdown,
        title,
        hint,
        fieldLabel,
        waitMessage,
        forgotText,
        inputMode,
        open,
        begin,
        press,
        eraseDigit,
        close,
        submit,
    }
}
