import { describe, expect, it } from 'vitest'
import type { DesktopBridge } from '../../electron/bridge'
import { createDesktopLibraryStorage } from '../../src/library/desktopLibraryStorage'

/** A bridge no call reaches: reading an asset's address asks nothing of the main process. */
const silentBridge = { invoke: () => Promise.reject(new Error('Not expected')) } as unknown as DesktopBridge

describe('createDesktopLibraryStorage', () => {
    it('reaches the installed assets under the origin it is given', async () => {
        const storage = createDesktopLibraryStorage(silentBridge, 'app://datajack')

        expect(await storage.assetUrl('abc.png')).toBe('app://datajack/installed-assets/abc.png')
    })
})
