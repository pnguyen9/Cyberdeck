import { readonly, ref, type Ref } from 'vue'

/**
 * The panel open over the stage, which takes the keyboard and the mouse. `none` for the stage itself; `map` the dungeon map,
 * `party` the party's cards full screen, `closeUp` a card or a gauge of the stage shown large and `leave` the question asked
 * before leaving, each but the close-up named like the action that opens and closes it.
 */
export type PlayerPanel = 'none' | 'log' | 'journal' | 'save' | 'load' | 'settings' | 'map' | 'party' | 'closeUp' | 'leave'

export interface Panels {
    /** The panel open over the stage. At most one is open at a time. */
    readonly openPanel: Readonly<Ref<PlayerPanel>>
    /** Opens a panel over the stage, closing the one open. */
    open: (panel: Exclude<PlayerPanel, 'none'>) => void
    /** Closes the panel open, giving the stage back its inputs. */
    close: () => void
    /**
     * The state of the story beside the stage, for an author testing it. It is not one of the panels:
     * it stays shown under them, out of sight while one is open.
     */
    readonly isStateShown: Readonly<Ref<boolean>>
    toggleState: () => void
    hideState: () => void
}

/** The panels over the player's stage, opened and closed only through these commands. */
export function usePanels(): Panels {
    const openPanel = ref<PlayerPanel>('none')
    const isStateShown = ref(false)

    return {
        openPanel: readonly(openPanel),
        open: panel => {
            openPanel.value = panel
        },
        close: () => {
            openPanel.value = 'none'
        },
        isStateShown: readonly(isStateShown),
        toggleState: () => {
            isStateShown.value = !isStateShown.value
        },
        hideState: () => {
            isStateShown.value = false
        },
    }
}
