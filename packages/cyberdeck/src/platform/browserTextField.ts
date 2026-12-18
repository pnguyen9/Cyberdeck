import type { TextField } from '../editing/textField'

/** A text area as the browser edits it, over the view's element, null while it is not drawn. */
export function createBrowserTextField(element: () => HTMLTextAreaElement | null): TextField {
    return {
        read: () => {
            const field = element()

            return field === null ? null : { value: field.value, start: field.selectionStart, end: field.selectionEnd }
        },
        select: (start, end) => element()?.setSelectionRange(start, end),
        replace: (from, to, replacement) => {
            const field = element()

            if (field === null) {
                return
            }
            field.focus()
            field.setSelectionRange(from, to)
            /* eslint-disable-next-line @typescript-eslint/no-deprecated --
               execCommand alone keeps the change in the field's undo history. setRangeText covers browsers without it. */
            const isReplaced = replacement === '' ? document.execCommand('delete') : document.execCommand('insertText', false, replacement)

            if (!isReplaced) {
                field.setRangeText(replacement, from, to, 'end')
                field.dispatchEvent(new Event('input'))
            }
        },
    }
}
