import { provide, type InjectionKey } from 'vue'
import { injectProvided, INSIDE_PROJECT } from '../provided'

/** The date the work on the open project is dated with: its edits, backups and exports. */
export type EditorClock = () => Date

const EDITOR_CLOCK: InjectionKey<EditorClock> = Symbol('editor clock')

export function provideEditorClock(now: EditorClock): void {
  provide(EDITOR_CLOCK, now)
}

export function useEditorClock(): EditorClock {
  return injectProvided(EDITOR_CLOCK, 'editor clock', INSIDE_PROJECT)
}
