import { afterEach, describe, expect, it, vi } from 'vitest'
import { desktopBridgeAt } from '../src/platform/desktopBridge'

describe('desktopBridgeAt', () => {
    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('finds the bridge the preload script exposed under that name', () => {
        const bridge = { invoke: () => Promise.resolve() }

        vi.stubGlobal('window', { playerDesktop: bridge })

        expect(desktopBridgeAt('playerDesktop')).toBe(bridge)
    })

    it('finds nothing in a browser, where no preload script ran', () => {
        vi.stubGlobal('window', {})

        expect(desktopBridgeAt('playerDesktop')).toBeUndefined()
    })
})
