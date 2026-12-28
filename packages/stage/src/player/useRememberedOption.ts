import type { StoredChoice } from '@cyberdeck/core'
import { ref } from 'vue'

export interface RememberedOptionDependencies {
    /** Whether the player asked for it: `PlayerSettings.rememberOption`. */
    isOn: () => boolean
}

export interface RememberedOption {
    /**
     * The place of the option selected as a choice's options appear: the place the player picked last,
     * or the last option when the choice has fewer. None while the setting is off, before the
     * player's first pick, or for a choice without options. After a cancelling option (`[cancel]`), a
     * choice the player picked in before opens on that pick, whatever the setting: backing out of a
     * target returns to the action chosen.
     */
    selectedIndexOf: (choice: StoredChoice) => number | null
    /** The identifier of the option picked last in a choice, cancelling options apart, whatever the setting. */
    pickedLastIn: (choiceId: string) => string | undefined
    /** Notes the place of the option the player picked among those the choice showed. */
    remember: (choice: StoredChoice, optionId: string) => void
}

/**
 * The option a choice's options open on, as some role-playing games do: the one at the place picked
 * last, so that Enter repeats the last action. Kept while the game plays, never in a save, and
 * noted even while the setting is off, so that turning it on takes effect at the next choice.
 */
export function useRememberedOption(dependencies: RememberedOptionDependencies): RememberedOption {
    const pickedIndex = ref<number | null>(null)
    /** The option picked last in each choice, by the choice's identifier, which backing out returns to. */
    const pickedOptions = new Map<string, string>()
    const isBackingOut = ref(false)

    function backedOutIndexOf(choice: StoredChoice): number | null {
        const optionId = isBackingOut.value ? pickedOptions.get(choice.id) : undefined
        const index = optionId === undefined ? -1 : choice.options.findIndex(option => option.id === optionId)

        return index === -1 ? null : index
    }

    return {
        selectedIndexOf: choice => {
            const count = choice.options.length
            const backedOut = backedOutIndexOf(choice)

            if (backedOut !== null) {
                return backedOut
            }
            return !dependencies.isOn() || pickedIndex.value === null || count === 0 ? null : Math.min(pickedIndex.value, count - 1)
        },
        pickedLastIn: choiceId => pickedOptions.get(choiceId),
        remember: (choice, optionId) => {
            const index = choice.options.findIndex(option => option.id === optionId)
            const isCancel = choice.options[index]?.cancel === true

            isBackingOut.value = isCancel

            if (index !== -1 && !isCancel) {
                pickedIndex.value = index
                pickedOptions.set(choice.id, optionId)
            }
        },
    }
}
