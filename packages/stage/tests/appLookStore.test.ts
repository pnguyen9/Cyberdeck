import { describe, expect, it } from 'vitest'
import { DEFAULT_APP_LOOK, PRESET_LOOKS, type AppLook } from '../src/look/appLook'
import { createAppLookStore } from '../src/platform/appLookStore'
import { memoryStorage } from './memoryStorage'

describe('the look kept in a storage', () => {
    it('stands in the default when it cannot be read', () => {
        const storage = memoryStorage()
        const store = createAppLookStore(() => storage, 'app:look')

        expect(store.isKept()).toBe(false)
        expect(store.read()).toEqual({ look: DEFAULT_APP_LOOK, custom: null })
        expect(store.write({ look: PRESET_LOOKS.graphite, custom: null })).toBe(true)
        expect(store.read()).toEqual({ look: PRESET_LOOKS.graphite, custom: null })
        storage.setItem('app:look', '{broken')
        expect(store.isKept()).toBe(true)
        expect(store.read()).toEqual({ look: DEFAULT_APP_LOOK, custom: null })
        const refusing = createAppLookStore(() => {
            throw new Error('denied')
        }, 'app:look')

        expect(refusing.isKept()).toBe(false)
        expect(refusing.read()).toEqual({ look: DEFAULT_APP_LOOK, custom: null })
        expect(refusing.write({ look: DEFAULT_APP_LOOK, custom: null })).toBe(false)
    })

    it('keeps the last custom look beside a preset taken, to come back to', () => {
        const storage = memoryStorage()
        const store = createAppLookStore(() => storage, 'app:look')
        const own: AppLook = { ...PRESET_LOOKS.paper, borderKind: 'dotted' }

        store.write({ look: PRESET_LOOKS.dusk, custom: own })
        expect(store.read()).toEqual({ look: PRESET_LOOKS.dusk, custom: own })
        expect(JSON.parse(storage.getItem('app:look') ?? '')).toEqual({ ...PRESET_LOOKS.dusk, custom: own })
        store.write({ look: PRESET_LOOKS.dusk, custom: null })
        expect(JSON.parse(storage.getItem('app:look') ?? '')).toEqual(PRESET_LOOKS.dusk)
    })
})
