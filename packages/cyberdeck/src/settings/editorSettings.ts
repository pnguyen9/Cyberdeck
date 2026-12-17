import { injectProvided, INSIDE_APP, readStoredJson, writeStoredJson } from '@cyberdeck/stage'
import { provide, shallowRef, type InjectionKey, type ShallowRef } from 'vue'

/** Choices of the author about the editor itself. */
export interface EditorSettings {
    /** Blocks holding more pages than this show as one card in the storyboard. */
    blockPageLimit: number
    /**
     * Text exports join the pages cut from one paragraph, to read as written. Otherwise each page is a
     * paragraph.
     */
    paragraphsAsWritten: boolean
}

/** The editor's settings, which change through `change` alone. */
export interface EditorSettingsStore {
    settings: Readonly<ShallowRef<Readonly<EditorSettings>>>
    /** Takes the fields given that are valid, a block page limit only as a whole number from 1; the others keep their value. */
    change: (fields: Partial<EditorSettings>) => void
}

const STORAGE_KEY = 'cyberdeck:settings'
const DEFAULT_SETTINGS: EditorSettings = { blockPageLimit: 5, paragraphsAsWritten: false }

/** The settings `fields` make of `current`: each field valid replaces its value, any other is left out. */
function withValidFields(current: EditorSettings, fields: Partial<Record<keyof EditorSettings, unknown>>): EditorSettings {
    const limit = fields.blockPageLimit
    const asWritten = fields.paragraphsAsWritten

    return {
        blockPageLimit: typeof limit === 'number' && Number.isInteger(limit) && limit >= 1 ? limit : current.blockPageLimit,
        paragraphsAsWritten: typeof asWritten === 'boolean' ? asWritten : current.paragraphsAsWritten,
    }
}

function load(getStorage: () => Storage): EditorSettings {
    const saved = readStoredJson(getStorage, STORAGE_KEY)

    return typeof saved === 'object' && saved !== null ? withValidFields(DEFAULT_SETTINGS, saved) : DEFAULT_SETTINGS
}

/**
 * The editor's settings, kept in a `Storage` (`localStorage`) as they change. When storage refuses,
 * a setting lasts until the page is closed.
 */
export function createEditorSettings(getStorage: () => Storage): EditorSettingsStore {
    const settings = shallowRef<EditorSettings>(load(getStorage))

    return {
        settings,
        change: (fields) => {
            settings.value = withValidFields(settings.value, fields)
            writeStoredJson(getStorage, STORAGE_KEY, settings.value)
        },
    }
}

const EDITOR_SETTINGS: InjectionKey<EditorSettingsStore> = Symbol('editor settings')

export function provideEditorSettings(store: EditorSettingsStore): void {
    provide(EDITOR_SETTINGS, store)
}

export function useEditorSettings(): EditorSettingsStore {
    return injectProvided(EDITOR_SETTINGS, 'editor settings', INSIDE_APP)
}
