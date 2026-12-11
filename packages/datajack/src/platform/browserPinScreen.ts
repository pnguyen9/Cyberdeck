import type { PinScreen } from '../profiles/usePinDialog'

/** The elements of the PIN dialog, once the view has drawn them. */
export interface PinScreenElements {
    dialog: () => HTMLDialogElement | null
    field: () => HTMLInputElement | null
}

/** The PIN dialog as the browser draws it: a modal `<dialog>` over the screen. */
export function createBrowserPinScreen(elements: PinScreenElements): PinScreen {
    return {
        open: () => elements.dialog()?.showModal(),
        close: () => elements.dialog()?.close(),
        focusField: () => elements.field()?.focus(),
    }
}
