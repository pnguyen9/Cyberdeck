import type { Locale } from '../i18n/locale'
import { messagesIn } from '../i18n/messages'
import { wordsForCode } from '../i18n/messageWords'
import { codePrinting, printedOn, type KeyboardLayout } from './keyboardLayout'

/** What the player can do with an input. */
export type PlayerAction =
    | 'advance'
    | 'back'
    | 'log'
    | 'journal'
    | 'save'
    | 'load'
    | 'skip'
    | 'auto'
    | 'map'
    | 'party'
    | 'foldMenu'
    | 'hideText'
    | 'settings'
    | 'fullscreen'
    | 'leave'
    | 'markTile'
    | 'walkForward'
    | 'walkBack'
    | 'turnLeft'
    | 'turnRight'
    | 'walkMenu'
    | 'cancelChoice'

/**
 * Where an action is done: everywhere, on the tiles of a grid that marks (`marking Flag`), during a walk, or at a
 * choice with an option that cancels (`[cancel]`).
 * The inputs of a grid's or a walk's actions may be the everyday actions' too, which keep them everywhere else.
 */
export type ActionPlace = 'everyday' | 'grid' | 'walk' | 'choice'

const ACTION_PLACES: Partial<Record<PlayerAction, ActionPlace>> = {
    markTile: 'grid',
    walkForward: 'walk',
    walkBack: 'walk',
    turnLeft: 'walk',
    turnRight: 'walk',
    walkMenu: 'walk',
    cancelChoice: 'choice',
}

/** Where an action is done. */
export function actionPlace(action: PlayerAction): ActionPlace {
    return ACTION_PLACES[action] ?? 'everyday'
}

/**
 * An input that triggers an action. Keys are identified by physical position (`KeyboardEvent.code`),
 * so that a binding means the same key on AZERTY and QWERTY keyboards.
 */
export type InputBinding =
    | { type: 'key'; code: string }
    | { type: 'mouseButton'; button: number }
    | { type: 'wheel'; direction: 'up' | 'down' }

export type Bindings = Readonly<Record<PlayerAction, readonly InputBinding[]>>

/** `MouseEvent.button` values. */
export const MOUSE_BUTTON = { main: 0, middle: 1, secondary: 2, back: 3, forward: 4 } as const

/**
 * The default inputs, letters at their place on a US keyboard: `defaultBindings` moves them to the
 * keys printing the same letters on the player's keyboard.
 */
export const DEFAULT_BINDINGS: Bindings = {
    advance: [
        { type: 'key', code: 'Space' },
        { type: 'key', code: 'Enter' },
        { type: 'key', code: 'NumpadEnter' },
        { type: 'key', code: 'ArrowRight' },
        { type: 'mouseButton', button: MOUSE_BUTTON.main },
        { type: 'mouseButton', button: MOUSE_BUTTON.forward },
        { type: 'wheel', direction: 'down' },
    ],
    back: [
        { type: 'key', code: 'ArrowLeft' },
        { type: 'key', code: 'Backspace' },
        { type: 'key', code: 'PageUp' },
        { type: 'mouseButton', button: MOUSE_BUTTON.back },
        { type: 'wheel', direction: 'up' },
    ],
    log: [
        { type: 'key', code: 'KeyL' },
    ],
    journal: [
        { type: 'key', code: 'KeyJ' },
    ],
    save: [
        { type: 'key', code: 'KeyK' },
    ],
    load: [
        { type: 'key', code: 'KeyD' },
    ],
    auto: [
        { type: 'key', code: 'KeyA' },
    ],
    skip: [
        { type: 'key', code: 'KeyS' },
    ],
    map: [
        { type: 'key', code: 'KeyM' },
    ],
    party: [
        { type: 'key', code: 'KeyP' },
    ],
    foldMenu: [
        { type: 'key', code: 'KeyB' },
    ],
    hideText: [
        { type: 'key', code: 'KeyH' },
        { type: 'mouseButton', button: MOUSE_BUTTON.secondary },
    ],
    settings: [
        { type: 'key', code: 'KeyO' },
    ],
    fullscreen: [
        { type: 'key', code: 'KeyF' },
    ],
    leave: [
        { type: 'key', code: 'Escape' },
    ],
    markTile: [
        { type: 'key', code: 'KeyF' },
        { type: 'mouseButton', button: MOUSE_BUTTON.secondary },
    ],
    walkForward: [
        { type: 'key', code: 'ArrowUp' },
    ],
    walkBack: [
        { type: 'key', code: 'ArrowDown' },
    ],
    turnLeft: [
        { type: 'key', code: 'ArrowLeft' },
    ],
    turnRight: [
        { type: 'key', code: 'ArrowRight' },
    ],
    walkMenu: [
        { type: 'key', code: 'Enter' },
        { type: 'key', code: 'Space' },
        { type: 'key', code: 'NumpadEnter' },
        { type: 'key', code: 'KeyE' },
    ],
    cancelChoice: [
        { type: 'key', code: 'Escape' },
        { type: 'mouseButton', button: MOUSE_BUTTON.secondary },
    ],
}

export const PLAYER_ACTIONS = Object.keys(DEFAULT_BINDINGS) as PlayerAction[]

/** The default inputs on the player's keyboard (`layout`): Auto mode on the key printing A, whatever its place. */
export function defaultBindings(layout: KeyboardLayout | null): Bindings {
    const onPlayersKeyboard = (binding: InputBinding): InputBinding => {
        const letter = binding.type === 'key' ? /^Key([A-Z])$/.exec(binding.code)?.[1] : undefined
        const code = letter === undefined ? undefined : codePrinting(layout, letter.toLowerCase())

        return code === undefined ? binding : { type: 'key', code }
    }
    const entries = PLAYER_ACTIONS.map(action => [action, DEFAULT_BINDINGS[action].map(onPlayersKeyboard)])

    return Object.fromEntries(entries) as Record<PlayerAction, InputBinding[]>
}

/** The first key of an action, as its button shows it, if it has one. */
export function firstKeyOf(bindings: Bindings, action: PlayerAction): InputBinding | undefined {
    return bindings[action].find(binding => binding.type === 'key')
}

/**
 * The key each action's menu button shows beside its name: its first key, named by `nameOf`. Empty
 * for an action without one, and for all of them while the player does not ask for keys.
 */
export function menuKeys(bindings: Bindings, showsKeys: boolean, nameOf: (input: InputBinding) => string): Record<PlayerAction, string> {
    const keyOf = (action: PlayerAction) => {
        const key = showsKeys ? firstKeyOf(bindings, action) : undefined

        return key === undefined ? '' : nameOf(key)
    }

    return Object.fromEntries(PLAYER_ACTIONS.map(action => [action, keyOf(action)])) as Record<PlayerAction, string>
}

/** The action an input does where it is done: everywhere unless `place` says on a grid, during a walk or at a choice. */
function findAction(bindings: Bindings, matches: (binding: InputBinding) => boolean, place: ActionPlace = 'everyday'): PlayerAction | null {
    const actions = (Object.keys(bindings) as PlayerAction[]).filter(action => actionPlace(action) === place)

    return actions.find(action => bindings[action].some(matches)) ?? null
}

/** Whether an input marks a tile, on a grid that marks. */
export function marksTile(bindings: Bindings, input: InputBinding): boolean {
    return bindings.markTile.some(binding => isSameInput(binding, input))
}

/** The action a key does, everywhere or, with `place`, on a grid, during a walk or at a choice. */
export function actionForKey(bindings: Bindings, code: string, place: ActionPlace = 'everyday'): PlayerAction | null {
    return findAction(bindings, binding => binding.type === 'key' && binding.code === code, place)
}

/** The action a mouse button does, everywhere or, with `place`, on a grid, during a walk or at a choice. */
export function actionForMouseButton(bindings: Bindings, button: number, place: ActionPlace = 'everyday'): PlayerAction | null {
    return findAction(bindings, binding => binding.type === 'mouseButton' && binding.button === button, place)
}

/** `deltaY` as in `WheelEvent`: negative when the wheel turns up. */
export function actionForWheel(bindings: Bindings, deltaY: number): PlayerAction | null {
    if (deltaY === 0) {
        return null
    }
    const direction = deltaY < 0 ? 'up' : 'down'

    return findAction(bindings, binding => binding.type === 'wheel' && binding.direction === direction)
}

/** Whether two inputs, or two lists of inputs, are the same. */
export function isSameInput<Input extends InputBinding | readonly InputBinding[]>(first: Input, second: Input): boolean {
    return JSON.stringify(first) === JSON.stringify(second)
}

/**
 * Whether a key press may be a binding's: bindings hold single keys, so with Ctrl, Alt or ⌘ held the
 * key is the browser's or the system's shortcut. The modifier keys themselves may be bound.
 */
export function isPlainKeyPress(event: KeyboardEvent): boolean {
    return !(event.ctrlKey || event.altKey || event.metaKey) || /^(Control|Alt|Meta|Shift|OS)/.test(event.code)
}

/**
 * Gives `input` to `action`, taking it from whichever action had it: an everyday action from another,
 * a grid's or a walk's from another of the same place. Returns new bindings.
 */
export function rebind(bindings: Bindings, action: PlayerAction, input: InputBinding): Bindings {
    const actions = Object.keys(bindings) as PlayerAction[]
    const withoutInput = Object.fromEntries(
        actions.map(candidate => [
            candidate,
            actionPlace(candidate) === actionPlace(action)
                ? bindings[candidate].filter(binding => !isSameInput(binding, input))
                : bindings[candidate],
        ]),
    ) as Record<PlayerAction, InputBinding[]>

    return { ...withoutInput, [action]: [...withoutInput[action], input] }
}

/** Removes an input from an action. */
export function unbind(bindings: Bindings, action: PlayerAction, input: InputBinding): Bindings {
    return { ...bindings, [action]: bindings[action].filter(binding => !isSameInput(binding, input)) }
}

/** The action that has the input among those of its kind, if any: the one it is taken from when given to `action`. */
export function actionOf(bindings: Bindings, input: InputBinding, action: PlayerAction): PlayerAction | null {
    return findAction(bindings, binding => isSameInput(binding, input), actionPlace(action))
}

const MOUSE_BUTTON_NAMES = Object.fromEntries(Object.entries(MOUSE_BUTTON).map(([name, button]) => [button, name])) as
    Readonly<Record<number, keyof typeof MOUSE_BUTTON>>

/**
 * An input as players call it, in their language. A key is named by what it prints on the player's
 * keyboard where the browser tells it (`layout`), else after the US layout, which `code` follows.
 */
export function describeInput(input: InputBinding, locale: Locale, layout: KeyboardLayout | null): string {
    const names = messagesIn(locale).input

    switch (input.type) {
        case 'key': {
            const keypadKey = /^Numpad(.+)$/.exec(input.code)?.[1]

            return wordsForCode(names.keys, input.code)
                ?? printedOn(layout, input.code)?.replace(/^[a-z]$/, letter => letter.toUpperCase())
                ?? (keypadKey === undefined
                    ? input.code.replace(/^(Key|Digit)/, '')
                    : names.keypadKey({ name: wordsForCode(names.keypadSymbols, keypadKey) ?? keypadKey }))
        }
        case 'mouseButton': {
            const buttonName = MOUSE_BUTTON_NAMES[input.button]

            return buttonName === undefined ? names.mouseButton({ number: input.button + 1 }) : names.mouseButtons[buttonName]
        }
        case 'wheel':
            return input.direction === 'up' ? names.wheelUp : names.wheelDown
    }
}
