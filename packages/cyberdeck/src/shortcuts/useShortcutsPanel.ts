import { readonly, ref } from 'vue'
import type { ShortcutStore } from './shortcutStore'
import { chordOf, conflictsOf, type KeyChord, type KeyPress, type ListenToKeys, type ShortcutId } from './shortcuts'

/** New keys that belong to other actions, waiting for the author to confirm them. */
export interface PendingChange {
    actionId: ShortcutId
    chord: KeyChord
    conflicts: ShortcutId[]
}

export interface ShortcutsPanelDependencies {
    store: Pick<ShortcutStore, 'shortcuts' | 'closePanel' | 'change'>
    /** Hears the keys before anything on the page sees them. */
    listenToKeys: ListenToKeys
}

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock'])

/**
 * The shortcuts' panel: an action is picked, then the next keys pressed are its new shortcut.
 * Modifiers alone wait for the key they go with, and Escape gives up. Keys that belong to other
 * actions wait for confirmation. Escape closes the panel when nothing is being captured or confirmed.
 */
export function useShortcutsPanel(dependencies: ShortcutsPanelDependencies) {
    const { store } = dependencies
    /** The action waiting for its new keys. */
    const capturing = ref<ShortcutId | null>(null)
    const pending = ref<PendingChange | null>(null)

    function pressKey(event: KeyPress) {
        if (capturing.value === null) {
            if (event.key === 'Escape' && pending.value === null) {
                event.preventDefault()
                store.closePanel()
            }
            return
        }

        if (MODIFIER_KEYS.has(event.key)) {
            return
        }
        event.preventDefault()
        event.stopPropagation()
        const actionId = capturing.value

        capturing.value = null

        if (event.key === 'Escape') {
            return
        }
        const chord = chordOf(event)
        const conflicts = conflictsOf(store.shortcuts.value, actionId, chord)

        if (conflicts.length === 0) {
            store.change(actionId, chord)
        } else {
            pending.value = { actionId, chord, conflicts }
        }
    }

    function capture(actionId: ShortcutId) {
        capturing.value = actionId
    }

    function confirm() {
        if (pending.value !== null) {
            store.change(pending.value.actionId, pending.value.chord)
            pending.value = null
        }
    }

    function keepAsItWas() {
        pending.value = null
    }

    dependencies.listenToKeys(pressKey)

    return { capturing: readonly(capturing), pending: readonly(pending), capture, confirm, keepAsItWas }
}
