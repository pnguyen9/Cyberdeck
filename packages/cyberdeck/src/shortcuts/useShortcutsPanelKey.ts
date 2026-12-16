import { onScopeDispose } from 'vue'
import { actionFor, type KeyPress } from './shortcuts'
import type { ShortcutStore } from './shortcutStore'

/** A key pressed, and whether it went to a field being typed in. */
export interface ShortcutPress {
    keys: KeyPress
    isTyping: boolean
}

/** The keys pressed anywhere on the page. */
export interface ShortcutKeys {
    /** Hands each press to `take`, whose `true` cancels the press's default. Returns what stops listening. */
    listen: (take: (press: ShortcutPress) => boolean) => () => void
}

export interface ShortcutsPanelKeyDependencies {
    keys: ShortcutKeys
    store: Pick<ShortcutStore, 'shortcuts' | 'isPanelOpen' | 'openPanel'>
    /** Whether a screen with keys of its own is shown: the preview's player. */
    hasOwnKeys: () => boolean
}

/**
 * The shortcuts' panel opens from anywhere but a field being typed in, and not over a screen with
 * keys of its own. Listens until the scope is disposed.
 */
export function useShortcutsPanelKey(dependencies: ShortcutsPanelKeyDependencies) {
    const { keys, store, hasOwnKeys } = dependencies
    const stop = keys.listen(press => {
        const opens = !press.isTyping
            && !hasOwnKeys()
            && !store.isPanelOpen.value
            && actionFor(store.shortcuts.value, press.keys, 'Everywhere') === 'showShortcuts'

        if (opens) {
            store.openPanel()
        }

        return opens
    })

    onScopeDispose(stop)
}
