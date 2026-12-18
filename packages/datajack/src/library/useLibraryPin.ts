import { ref, shallowReadonly } from 'vue'
import type { PinOutcome } from '../model/profileReports'

export interface LibraryPinDependencies {
    /** Whether the profile has a PIN now. */
    isLocked: () => boolean
    /** Opens the dialog that sets, changes or removes the PIN; `then` runs once it did, with what to tell the player. */
    managePin: (then: (outcome: PinOutcome | null) => void) => void
    /** Tells the player what the dialog did, in the library's status line. */
    tell: (outcome: PinOutcome | null) => void
}

/** The library's PIN button: whether the profile has a PIN, read again whenever the dialog sets, changes or removes it. */
export function useLibraryPin(dependencies: LibraryPinDependencies) {
    const { isLocked, managePin, tell } = dependencies
    const hasPin = ref(isLocked())

    function choosePin() {
        managePin(outcome => {
            hasPin.value = isLocked()
            tell(outcome)
        })
    }

    return { hasPin: shallowReadonly(hasPin), choosePin }
}
