import type { Locale } from '@cyberdeck/stage'
import { listText } from '@cyberdeck/stage/listText'
import { computed, readonly, ref } from 'vue'
import type { ShortcutStore } from './shortcutStore'
import type { Messages } from '../i18n/messages'
import {
    chordDescriber,
    chordOf,
    fixedKeysOf,
    screenName,
    conflictsOf,
    SHORTCUT_ACTIONS,
    type KeyChord,
    type KeyPress,
    type ListenToKeys,
    type ShortcutId,
    type ShortcutScreen,
} from './shortcuts'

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
    locale: () => Locale
    messages: () => Pick<Messages['shortcut'], 'screens' | 'actions' | 'fixedKeys' | 'quotedAction' | 'alreadyUsed' | 'useFor'>
}

/** The screens the panel lists, in its order. */
const SCREENS: readonly ShortcutScreen[] = ['Storyboard', 'Editing a page', 'Everywhere']

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock'])

/**
 * The shortcuts' panel: an action is picked, then the next keys pressed are its new shortcut.
 * Modifiers alone wait for the key they go with, and Escape gives up. Keys that belong to other
 * actions wait for confirmation. Escape closes the panel when nothing is being captured or confirmed.
 */
export function useShortcutsPanel(dependencies: ShortcutsPanelDependencies) {
    const { store, locale, messages } = dependencies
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

    /** Each screen's actions, named and with their keys as written, then the keys it gives that cannot change. */
    const groups = computed(() => {
        const text = messages()
        const describeChord = chordDescriber(locale())

        return SCREENS.map(screen => ({
            screen,
            title: screenName(screen, text),
            actions: SHORTCUT_ACTIONS.filter(action => action.screen === screen).map(action => ({
                id: action.id,
                label: text.actions[action.id],
                keys: store.shortcuts.value[action.id].map(describeChord),
            })),
            fixed: fixedKeysOf(screen, text),
        }))
    })
    /** The question about keys other actions have, and its answer to take them: null while none waits. */
    const pendingText = computed(() => {
        const change = pending.value

        if (change === null) {
            return null
        }
        const text = messages()
        const keys = chordDescriber(locale())(change.chord)
        const actions = change.conflicts.map(actionId => text.quotedAction({ action: text.actions[actionId] }))

        return {
            question: text.alreadyUsed({ keys, actions: listText(actions, locale()) }),
            useFor: text.useFor({ action: text.actions[change.actionId] }),
        }
    })

    dependencies.listenToKeys(pressKey)

    return { capturing: readonly(capturing), pending: readonly(pending), groups, pendingText, capture, confirm, keepAsItWas }
}
