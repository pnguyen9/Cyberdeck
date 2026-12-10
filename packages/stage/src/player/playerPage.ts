import type { KeyPress } from '../input/usePlayerInput'

/** What the player does with the keys and mouse buttons pressed anywhere on the page. */
export interface PageInputs {
  /** Whether the key was taken: its default is then cancelled. */
  pressKey: (press: KeyPress) => boolean
  /** Whether the button was taken: its default is then cancelled. */
  pressButton: (button: number) => boolean
  /** Whether the button was taken: its default is then cancelled. */
  releaseButton: (button: number) => boolean
}

/** The page a game is played on, as far as the player listens to it. Each listening returns how to stop it. */
export interface PlayerPagePort {
  /** Hands the keys and mouse buttons pressed anywhere on the page to the player. */
  listenToInputs: (inputs: PageInputs) => () => void
  /** Calls back each time the page is hidden or closed. */
  onHidden: (callback: () => void) => () => void
}
