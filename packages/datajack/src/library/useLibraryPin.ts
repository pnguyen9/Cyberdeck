import { ref, shallowReadonly } from 'vue'

export interface LibraryPinDependencies {
    /** Whether the profile has a PIN now. */
    isLocked: () => boolean
    /** Opens the dialog that sets, changes or removes the PIN; `then` runs once it did, with what to tell the player. */
    managePin: (then: (said: string | null) => void) => void
    /** Tells the player what the dialog said, in the library's status line. */
    tell: (said: string | null) => void
}

/** The library's PIN button: whether the profile has a PIN, read again whenever the dialog sets, changes or removes it. */
export function useLibraryPin(dependencies: LibraryPinDependencies) {
    const { isLocked, managePin, tell } = dependencies
    const hasPin = ref(isLocked())

    function choosePin() {
        managePin(said => {
            hasPin.value = isLocked()
            tell(said)
        })
    }

    return { hasPin: shallowReadonly(hasPin), choosePin }
}
