import { computed, type ComputedRef, type Ref } from 'vue'
import { useLocale, type Locale } from '../i18n/locale'
import { describeInput, menuKeys, type Bindings, type PlayerAction } from './bindings'
import { useKeyboardLayout, type KeyboardLayout } from './keyboardLayout'

/**
 * The name of the key at `code` (a `KeyboardEvent.code`), in the screens' language and as printed on
 * the player's keyboard: renamed when either changes.
 */
export function keyNameIn(code: string, locale: Readonly<Ref<Locale>>, layout: Readonly<Ref<KeyboardLayout | null>>): ComputedRef<string> {
    return computed(() => describeInput({ type: 'key', code }, locale.value, layout.value))
}

/** The name of the key at `code`, as a screen of the application shows it: see `keyNameIn`. */
export function useKeyName(code: string): ComputedRef<string> {
    return keyNameIn(code, useLocale(), useKeyboardLayout())
}

/** The first key of each action, named as a screen of the application shows it: see `keyNameIn`. Empty for an action without one. */
export function useActionKeys(bindings: () => Bindings): ComputedRef<Record<PlayerAction, string>> {
    const locale = useLocale()
    const layout = useKeyboardLayout()

    return computed(() => menuKeys(bindings(), true, input => describeInput(input, locale.value, layout.value)))
}

/** How far an arrow key's name turns from an arrow pointing left, in degrees clockwise. Null for every other key's name. */
export function arrowKeyTurn(name: string): number | null {
    const quarters = ['←', '↑', '→', '↓'].indexOf(name)

    return quarters === -1 ? null : quarters * 90
}
