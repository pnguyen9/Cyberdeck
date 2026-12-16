import { nextTick, ref, type Ref } from 'vue'
import { useBackdropClose } from './backdropClose'

/** What happens around a modal dialog: just before it opens, and once it closed. */
export interface ModalDialogHooks {
    beforeOpen?: () => void
    afterClose?: () => void
}

/**
 * A modal `<dialog>` mounted only while open: `open` mounts it, then shows it once drawn; closing it,
 * by Escape, its backdrop or `close`, unmounts it. Bind `onClose` to its `close` event and `backdrop`'s
 * handlers on it.
 */
export function useModalDialog(dialog: Readonly<Ref<HTMLDialogElement | null>>, hooks: ModalDialogHooks = {}) {
    const isOpen = ref(false)

    return {
        isOpen,
        backdrop: useBackdropClose(dialog),
        open: async () => {
            hooks.beforeOpen?.()
            isOpen.value = true
            await nextTick()
            dialog.value?.showModal()
        },
        close: () => dialog.value?.close(),
        onClose: () => {
            isOpen.value = false
            hooks.afterClose?.()
        },
    }
}
