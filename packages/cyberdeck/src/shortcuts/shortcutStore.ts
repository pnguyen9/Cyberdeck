import { provide, ref, shallowRef, type InjectionKey, type Ref, type ShallowRef } from 'vue'
import { injectProvided, INSIDE_APP } from '../provided'
import {
  assignChord,
  DEFAULT_SHORTCUTS,
  loadShortcuts,
  saveShortcuts,
  SHORTCUT_ACTIONS,
  type KeyChord,
  type ShortcutId,
  type ShortcutMap,
} from './shortcuts'

/** The keys in use, shared by every screen; changes are saved at once. */
export interface ShortcutStore {
  shortcuts: Readonly<ShallowRef<ShortcutMap>>
  isPanelOpen: Ref<boolean>
  change: (actionId: ShortcutId, chord: KeyChord) => void
  reset: (actionId: ShortcutId) => void
  resetAll: () => void
}

/** Shortcuts kept in a `Storage` (`localStorage`). */
export function createShortcutStore(getStorage: () => Storage): ShortcutStore {
  const shortcuts = shallowRef<ShortcutMap>(loadShortcuts(getStorage))
  const store = (map: ShortcutMap) => {
    shortcuts.value = map
    saveShortcuts(getStorage, map)
  }
  return {
    shortcuts,
    isPanelOpen: ref(false),
    change: (actionId, chord) => store(assignChord(shortcuts.value, actionId, chord)),
    reset: actionId => store({ ...shortcuts.value, [actionId]: SHORTCUT_ACTIONS.find(action => action.id === actionId)?.defaults ?? [] }),
    resetAll: () => store(DEFAULT_SHORTCUTS),
  }
}

const SHORTCUT_STORE: InjectionKey<ShortcutStore> = Symbol('shortcut store')

export function provideShortcuts(store: ShortcutStore): void {
  provide(SHORTCUT_STORE, store)
}

export function useShortcuts(): ShortcutStore {
  return injectProvided(SHORTCUT_STORE, 'shortcut store', INSIDE_APP)
}
