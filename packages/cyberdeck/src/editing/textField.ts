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
