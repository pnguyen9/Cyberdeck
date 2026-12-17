import { describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { useBackdropClose } from '../src/app/backdropClose'

/** A dialog whose box spans 100 to 200 across and down, noting whether it was closed. */
function fakeDialog() {
    const dialog = {
        isClosed: false,
        getBoundingClientRect: () => ({ left: 100, right: 200, top: 100, bottom: 200 }),
        close: () => {
            dialog.isClosed = true
        },
    }

    return dialog
}

/** The dialog with its backdrop handlers, and a press from one point to another, on the dialog itself unless `target` says otherwise. */
function dialogPressed() {
    const dialog = fakeDialog()
    const backdrop = useBackdropClose(shallowRef(dialog as unknown as HTMLDialogElement))

    function press(from: [number, number], to: [number, number], target: unknown = dialog) {
        backdrop.onPointerDown({ target, clientX: from[0], clientY: from[1] } as unknown as PointerEvent)
        backdrop.onClick({ target, clientX: to[0], clientY: to[1] } as unknown as MouseEvent)
    }
    return { dialog, press }
}

describe('a click on a dialog\'s backdrop', () => {
    it('closes the dialog when the press starts and ends outside its box', () => {
        const { dialog, press } = dialogPressed()

        press([50, 50], [250, 150])
        expect(dialog.isClosed).toBe(true)
    })

    it('leaves it open when the press starts or ends inside its box, as selecting text or dragging out of a field does', () => {
        const startedInside = dialogPressed()
        const endedInside = dialogPressed()

        startedInside.press([150, 150], [50, 50])
        endedInside.press([50, 50], [150, 150])
        expect(startedInside.dialog.isClosed).toBe(false)
        expect(endedInside.dialog.isClosed).toBe(false)
    })

    it('leaves it open when the press lands on something else than the dialog', () => {
        const { dialog, press } = dialogPressed()

        press([50, 50], [50, 50], { name: 'a button' })
        expect(dialog.isClosed).toBe(false)
    })

    it('forgets a press once its click came, so a later click alone closes nothing', () => {
        const dialog = fakeDialog()
        const backdrop = useBackdropClose(shallowRef(dialog as unknown as HTMLDialogElement))
        const outside = { target: dialog, clientX: 50, clientY: 50 }

        backdrop.onPointerDown({ ...outside, clientX: 150, clientY: 150 } as unknown as PointerEvent)
        backdrop.onClick(outside as unknown as MouseEvent)
        backdrop.onClick(outside as unknown as MouseEvent)
        expect(dialog.isClosed).toBe(false)
    })

    it('closes through the function given, which may keep the dialog open', () => {
        const dialog = fakeDialog()
        const closings: string[] = []
        const backdrop = useBackdropClose(shallowRef(dialog as unknown as HTMLDialogElement), () => closings.push('asked'))

        backdrop.onPointerDown({ target: dialog, clientX: 50, clientY: 50 } as unknown as PointerEvent)
        backdrop.onClick({ target: dialog, clientX: 50, clientY: 50 } as unknown as MouseEvent)
        expect(closings).toEqual(['asked'])
        expect(dialog.isClosed).toBe(false)
    })
})
