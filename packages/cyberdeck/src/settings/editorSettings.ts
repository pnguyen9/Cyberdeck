import { provide, ref, watch, type InjectionKey, type Ref } from 'vue'
import { injectProvided, INSIDE_APP } from '../provided'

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

const STORAGE_KEY = 'cyberdeck:settings'
const DEFAULT_SETTINGS: EditorSettings = { blockPageLimit: 5, paragraphsAsWritten: false }

function load(getStorage: () => Storage): EditorSettings {
  try {
    const saved: unknown = JSON.parse(getStorage().getItem(STORAGE_KEY) ?? '{}')
    const fields = typeof saved === 'object' && saved !== null ? saved as Partial<Record<keyof EditorSettings, unknown>> : {}
    const limit = fields.blockPageLimit
    return {
      blockPageLimit: typeof limit === 'number' && Number.isInteger(limit) && limit >= 1 ? limit : DEFAULT_SETTINGS.blockPageLimit,
      paragraphsAsWritten: fields.paragraphsAsWritten === true,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

/** The editor's settings, kept in a `Storage` (`localStorage`) as they change. */
export function createEditorSettings(getStorage: () => Storage): Ref<EditorSettings> {
  const settings = ref<EditorSettings>(load(getStorage))
  watch(settings, value => {
    try {
      getStorage().setItem(STORAGE_KEY, JSON.stringify(value))
    } catch {
      // Unsaved, the setting lasts until the page is closed.
    }
  }, { deep: true })
  return settings
}

const EDITOR_SETTINGS: InjectionKey<Ref<EditorSettings>> = Symbol('editor settings')

export function provideEditorSettings(settings: Ref<EditorSettings>): void {
  provide(EDITOR_SETTINGS, settings)
}

export function useEditorSettings(): Ref<EditorSettings> {
  return injectProvided(EDITOR_SETTINGS, 'editor settings', INSIDE_APP)
}
