import type { InputBinding } from './bindings'
import type { KeyPress } from './usePlayerInput'

/** What the player does with the keys and mouse buttons pressed anywhere on the page. */
export interface PageInputs {
    /** Whether the key was taken: its default is then cancelled. */
    pressKey: (press: KeyPress) => boolean
    /** A key let go, or with null every key, the page losing the keyboard: a key held down that moved the party moves it no more. */
    releaseKey?: (code: string | null) => void
    /** Whether the button was taken: its default is then cancelled. */
    pressButton: (button: number) => boolean
    /** Whether the button was taken: its default is then cancelled. */
    releaseButton: (button: number) => boolean
}

/** A key or mouse button pressed, as a binding would hold it. */
export type PressedInput = Extract<InputBinding, { type: 'key' | 'mouseButton' }>

/** The page a game is played on, as far as the player listens to it. Each listening returns how to stop it. */
export interface PlayerPagePort {
    /** Hands the keys and mouse buttons pressed anywhere on the page to the player. */
    listenToInputs: (inputs: PageInputs) => () => void
    /** Calls back each time the page is hidden or closed. */
    onHidden: (callback: () => void) => () => void
    /**
     * Hands the next key or mouse button pressed anywhere on the page to `take`, before anything else
     * on the page sees it, its default cancelled. Listens to one press only.
     */
    takeNextInput: (take: (input: PressedInput) => void) => () => void
    /** Whether `target` is, or is inside, a control of its own: a button, a field, a link or a grid's tile. */
    isOnControl: (target: EventTarget | null) => boolean
}
