import type { PinScreen, PinScreenElements } from '../profiles/usePinDialog'

/** The PIN dialog as the browser draws it: a modal `<dialog>` over the screen. */
export function createBrowserPinScreen(elements: PinScreenElements): PinScreen {
    return {
        open: () => elements.dialog()?.showModal(),
        close: () => elements.dialog()?.close(),
        focusField: () => elements.field()?.focus(),
    }
}
