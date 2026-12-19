import type { StoredChoice } from '@cyberdeck/core'
import { useRememberedOption, type RememberedOption } from './useRememberedOption'

export interface OptionPickingDependencies {
    /** The choice shown, null at any other stop. */
    choice: () => StoredChoice | null
    /** `, buttons stay`: the choice came back while the staging after the pick plays, and takes no pick yet. */
    isHeld: () => boolean
    /** Plays the option picked. */
    choose: (optionId: string) => void
    /** Whether the player asked for the option picked last to be selected next: `PlayerSettings.rememberOption`. */
    isRemembering: () => boolean
}

export interface OptionPicking {
    rememberedOption: RememberedOption
    /** An option the player picked, by a click, a tap, a key or going into a building: its place is remembered, and the story goes on. */
    chooseOption: (optionId: string) => void
    /** Escape, the right button or a two-finger tap at a choice with an option that backs out: that option, unless the choice is held. */
    cancelChoice: () => void
}

/** The player's picks among a choice's options, which the remembered option notes. */
export function useOptionPicking(dependencies: OptionPickingDependencies): OptionPicking {
    const rememberedOption = useRememberedOption({ isOn: dependencies.isRemembering })

    function chooseOption(optionId: string) {
        const shownChoice = dependencies.choice()

        if (shownChoice !== null) {
            rememberedOption.remember(shownChoice, optionId)
        }
        dependencies.choose(optionId)
    }

    return {
        rememberedOption,
        chooseOption,
        cancelChoice: () => {
            const cancelling = dependencies.choice()?.options.find(option => option.cancel === true)

            if (cancelling !== undefined && !dependencies.isHeld()) {
                chooseOption(cancelling.id)
            }
        },
    }
}
