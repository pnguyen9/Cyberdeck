import { computed, type ComputedRef, type Ref } from 'vue'
import { useLocale, type Locale } from '../i18n/locale'
import { describeInput } from './bindings'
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
