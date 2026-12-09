import { afterEach, describe, expect, it } from 'vitest'
import { knowsKeyboardLayout, printedOn, readKeyboardLayout, setKeyboardLayout, type KeyboardLayout } from '../src/input/keyboardLayout'
import { createFakeTimers } from './fakeTimers'

describe('reading the keyboard layout', () => {
  afterEach(() => setKeyboardLayout(null))

  it('names the keys as the browser says they are printed', async () => {
    const reader = { getLayoutMap: () => Promise.resolve<KeyboardLayout>(new Map([['KeyQ', 'a']])) }
    await readKeyboardLayout(reader, createFakeTimers().scheduler)
    expect(printedOn('KeyQ')).toBe('a')
  })

  it('starts without the layout when the browser is slow to tell it, or empty-handed', async () => {
    const timers = createFakeTimers()
    let isRead = false
    void readKeyboardLayout({ getLayoutMap: () => new Promise<KeyboardLayout>(() => {}) }, timers.scheduler, 500).then(() => {
      isRead = true
    })
    await timers.pass(499)
    expect(isRead).toBe(false)
    await timers.pass(1)
    await Promise.resolve()
    expect(isRead).toBe(true)
    await readKeyboardLayout({ getLayoutMap: () => Promise.resolve<KeyboardLayout>(new Map()) }, timers.scheduler)
    await readKeyboardLayout(undefined, timers.scheduler)
    expect(knowsKeyboardLayout()).toBe(false)
  })
})
