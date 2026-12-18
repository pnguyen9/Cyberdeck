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
    /** Where the caret marker of the layer drawn behind the field stands, in pixels; null while either is not drawn. */
    caretBox: () => CaretBox | null
    /** Scrolls the layer drawn behind the field as far as the field is scrolled. */
    followScroll: () => void
}

/** The caret marker's place in the field's visible area: from its top left corner, the field's scrolling taken off. */
export interface CaretBox {
    left: number
    top: number
    height: number
}

/** The view's elements a text field works over, each null while it is not drawn. */
export interface TextFieldElements {
    field: () => HTMLTextAreaElement | null
    /** The layer behind the field, laid out the same way, that draws the text. */
    layer: () => HTMLElement | null
    /** The empty mark the layer draws where the caret is. */
    caretMarker: () => HTMLElement | null
}

/** Makes a text field over the view's text area and the layer drawn behind it. */
export type TextFieldFactory = (elements: TextFieldElements) => TextField

const TEXT_FIELDS: InjectionKey<TextFieldFactory> = Symbol('text fields')

export function provideTextFields(createTextField: TextFieldFactory): void {
    provide(TEXT_FIELDS, createTextField)
}

export function useTextFields(): TextFieldFactory {
    return injectProvided(TEXT_FIELDS, 'text fields', INSIDE_APP)
}
