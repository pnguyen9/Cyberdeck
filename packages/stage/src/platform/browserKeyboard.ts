import type { KeyboardLayout, LayoutReader } from '../input/keyboardLayout'

/** The browser's Keyboard API, which Firefox and Safari do not have. */
interface NavigatorWithKeyboard {
    keyboard?: { getLayoutMap?: () => Promise<KeyboardLayout> }
}

/** The reader of the browser's keyboard layout. Undefined where the browser does not tell it. */
export function browserLayoutReader(): LayoutReader | undefined {
    const keyboard = (globalThis.navigator as NavigatorWithKeyboard | undefined)?.keyboard
    const getLayoutMap = keyboard?.getLayoutMap

    return getLayoutMap === undefined ? undefined : { getLayoutMap: () => getLayoutMap.call(keyboard) }
}
