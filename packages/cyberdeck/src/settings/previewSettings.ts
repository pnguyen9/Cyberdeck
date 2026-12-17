import { createStorageSettingsStore, type KeyboardLayout, type PlayerSettings } from '@cyberdeck/stage'
import { computed, shallowRef } from 'vue'

export interface PreviewSettingsDependencies {
    /** Where the settings are kept: the page's storage (`localStorage`, Electron's page too). */
    storage: () => Storage
    /** The author's keyboard, which the default keys follow. */
    keyboardLayout: () => KeyboardLayout | null
}

const STORAGE_KEY = 'cyberdeck:preview-settings'

/**
 * The author's player settings for previews: text speed, volumes, keys. Read once, and kept in the
 * storage as they change; when storage refuses, a change lasts until the page is closed.
 */
export function usePreviewSettings(dependencies: PreviewSettingsDependencies) {
    const store = createStorageSettingsStore(dependencies.storage, STORAGE_KEY, dependencies.keyboardLayout)
    const settings = shallowRef<PlayerSettings>(store.read())

    function changeSettings(value: PlayerSettings) {
        settings.value = value
        store.write(value)
    }

    return { settings: computed(() => settings.value), changeSettings }
}
