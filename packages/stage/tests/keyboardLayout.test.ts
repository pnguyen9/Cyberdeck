import { describe, expect, it } from 'vitest'
import { codePrinting, printedOn, readKeyboardLayout, type KeyboardLayout } from '../src/input/keyboardLayout'
import { createFakeTimers } from './fakeTimers'

describe('reading the keyboard layout', () => {
    it('names the keys as the browser says they are printed', async () => {
        const reader = { getLayoutMap: () => Promise.resolve<KeyboardLayout>(new Map([['KeyQ', 'a']])) }
        const layout = await readKeyboardLayout(reader, createFakeTimers().scheduler)

        expect(printedOn(layout.value, 'KeyQ')).toBe('a')
        expect(codePrinting(layout.value, 'a')).toBe('KeyQ')
    })

    it('starts without the layout when the browser is slow to tell it, and takes it once told', async () => {
        const timers = createFakeTimers()
        let tell: (layout: KeyboardLayout) => void = () => {}
        const slowReader = { getLayoutMap: () => new Promise<KeyboardLayout>(resolve => { tell = resolve }) }
        let known: KeyboardLayout | null | undefined
        const reading = readKeyboardLayout(slowReader, timers.scheduler, 500).then(layout => {
            known = layout.value
            return layout
        })

        await timers.pass(499)
        expect(known).toBeUndefined()
        await timers.pass(1)
        const layout = await reading

        expect(known).toBeNull()
        tell(new Map([['KeyQ', 'a']]))
        await Promise.resolve()
        expect(printedOn(layout.value, 'KeyQ')).toBe('a')
    })

    it('knows no layout from a browser empty-handed, or silent', async () => {
        const timers = createFakeTimers()
        const emptyHanded = { getLayoutMap: () => Promise.resolve<KeyboardLayout>(new Map()) }

        expect((await readKeyboardLayout(emptyHanded, timers.scheduler)).value).toBeNull()
        expect((await readKeyboardLayout(undefined, timers.scheduler)).value).toBeNull()
        expect(printedOn(null, 'KeyQ')).toBeUndefined()
    })
})
