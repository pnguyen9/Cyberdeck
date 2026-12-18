import { shallowReadonly, shallowRef } from 'vue'
import type { ProfileLocks } from '../model/profileLocks'
import type { PinOutcome } from '../model/profileReports'

/** What the PIN dialog is opened for: entering the profile, letting an action on its data go on, or setting the PIN. */
export type PinPurpose = 'enter' | 'confirm' | 'manage'

export interface PinAsked {
    profile: { id: string; name: string }
    purpose: PinPurpose
    /** Runs once the right PIN is entered, or the PIN set, changed or removed, with what to tell the player. */
    then: (outcome: PinOutcome | null) => void
}

/** The PIN asked of a view, before what it guards: shown while `asked` is not null. */
export function usePinAsk(locks: Pick<ProfileLocks, 'isLocked'>) {
    const asked = shallowRef<PinAsked | null>(null)

    return {
        asked: shallowReadonly(asked),
        /** Runs the action directly for a profile without a PIN. Otherwise asks for the PIN first. */
        withPin: (profile: PinAsked['profile'], purpose: 'enter' | 'confirm', action: () => unknown) => {
            if (locks.isLocked(profile.id)) {
                asked.value = { profile, purpose, then: () => void action() }
            } else {
                void action()
            }
        },
        managePin: (profile: PinAsked['profile'], then: PinAsked['then']) => {
            asked.value = { profile, purpose: 'manage', then }
        },
        pinDone: (outcome: PinOutcome | null) => {
            const shown = asked.value

            asked.value = null
            shown?.then(outcome)
        },
        pinClosed: () => {
            asked.value = null
        },
    }
}
