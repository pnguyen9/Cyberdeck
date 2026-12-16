import { describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { useModalDialog } from '../src/app/modalDialog'

/** A dialog element noting what was done to it. */
function fakeDialog(done: string[]) {
    return { showModal: () => done.push('showModal'), close: () => done.push('close') } as unknown as HTMLDialogElement
}

describe('a modal dialog', () => {
    it('is mounted, then shown once drawn, after what comes before it opens', async () => {
        const done: string[] = []
        const dialog = shallowRef<HTMLDialogElement | null>(null)
        const modal = useModalDialog(dialog, { beforeOpen: () => done.push('beforeOpen') })
        const opening = modal.open()

        expect(modal.isOpen.value).toBe(true)
        expect(done).toEqual(['beforeOpen'])
        dialog.value = fakeDialog(done)
        await opening
        expect(done).toEqual(['beforeOpen', 'showModal'])
    })

    it('is unmounted once closed, then does what comes after', () => {
        const done: string[] = []
        const modal = useModalDialog(shallowRef(fakeDialog(done)), { afterClose: () => done.push('afterClose') })

        modal.isOpen.value = true
        modal.close()
        modal.onClose()
        expect(modal.isOpen.value).toBe(false)
        expect(done).toEqual(['close', 'afterClose'])
    })
})
