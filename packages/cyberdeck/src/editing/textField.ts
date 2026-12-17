import { injectProvided, INSIDE_APP } from '@cyberdeck/stage'
import { provide, type InjectionKey } from 'vue'

/** What a text field holds: its text and the selection, `start` equal to `end` when it is a caret. */
export interface TextFieldState {
    value: string
    start: number
    end: number
}

/**
 * A text field the presenter reads and edits as the writer would: a change goes through the field's
 * own editing, so that its undo takes it back like typing.
 */
export interface TextField {
    /** Null while the field is not on the screen. */
    read: () => TextFieldState | null
    select: (start: number, end: number) => void
    /** Replaces the text from `from` to `to`, the caret left after the replacement. */
    replace: (from: number, to: number, replacement: string) => void
}

/** Makes a text field over the view's text area, null while it is not drawn. */
export type TextFieldFactory = (element: () => HTMLTextAreaElement | null) => TextField

const TEXT_FIELDS: InjectionKey<TextFieldFactory> = Symbol('text fields')

export function provideTextFields(createTextField: TextFieldFactory): void {
    provide(TEXT_FIELDS, createTextField)
}

export function useTextFields(): TextFieldFactory {
    return injectProvided(TEXT_FIELDS, 'text fields', INSIDE_APP)
}
