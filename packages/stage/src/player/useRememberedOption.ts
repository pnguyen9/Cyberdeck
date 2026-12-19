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
     * player's first pick, or for a choice without options.
     */
    selectedIndexOf: (choice: StoredChoice) => number | null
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

    return {
        selectedIndexOf: choice => {
            const count = choice.options.length

            return !dependencies.isOn() || pickedIndex.value === null || count === 0 ? null : Math.min(pickedIndex.value, count - 1)
        },
        remember: (choice, optionId) => {
            const index = choice.options.findIndex(option => option.id === optionId)

            if (index !== -1) {
                pickedIndex.value = index
            }
        },
    }
}
