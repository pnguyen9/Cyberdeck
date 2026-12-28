import type { StoryRuntime, WalkCommand, WalkOutcome } from '@cyberdeck/core'

/** What the player does during a walk, played through the runtime. */
export interface WalkPlayback {
    /**
     * A move of the party during a walk: what it did, null when no walk is shown. What a mark it arrives on plays waits
     * for `arrive`.
     */
    walk: (command: WalkCommand) => WalkOutcome | null
    /** Plays what the mark reached holds back, if anything. */
    arrive: () => void
    /** Plays the menu scene of the walk shown, `[walk: …, menu Camp]`, which returns to the walk once over. */
    openWalkMenu: () => void
}

/** `playForward` runs a runtime action, then shows where the story stands and starts its text. */
export function walkPlayback(
    runtime: Pick<StoryRuntime, 'walk' | 'isArriving' | 'arrive' | 'openWalkMenu'>,
    playForward: (action: () => void) => void,
): WalkPlayback {
    return {
        walk: command => {
            // Typed wide, as TypeScript does not see the action below assign it.
            let outcome = null as WalkOutcome | null

            playForward(() => {
                outcome = runtime.walk(command, true)
            })
            return outcome
        },
        arrive: () => {
            if (runtime.isArriving) {
                playForward(() => runtime.arrive())
            }
        },
        openWalkMenu: () => playForward(() => runtime.openWalkMenu()),
    }
}
