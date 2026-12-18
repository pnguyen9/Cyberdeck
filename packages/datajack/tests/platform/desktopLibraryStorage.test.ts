import { describe, expect, it } from 'vitest'
import type { DesktopBridge } from '../../shared/bridge'
import { LibraryNotStoredError } from '../../src/model/gameLibrary'
import { createDesktopLibraryStorage } from '../../src/platform/desktopLibraryStorage'

/** A bridge no call reaches: reading an asset's address asks nothing of the main process. */
const silentBridge = { invoke: () => Promise.reject(new Error('Not expected')) } as unknown as DesktopBridge

describe('createDesktopLibraryStorage', () => {
    it('reaches the installed assets under the origin it is given', async () => {
        const storage = createDesktopLibraryStorage(silentBridge, 'app://datajack')

        expect(await storage.assetUrl('abc.png')).toBe('app://datajack/installed-assets/abc.png')
    })

    it('turns a change the main process fails into the library not stored, and a read into the library not read, as in the browser', async () => {
        const rejectingBridge = { invoke: () => Promise.reject(new Error('ENOENT: no such file or directory')) } as unknown as DesktopBridge
        const storage = createDesktopLibraryStorage(rejectingBridge, 'app://datajack')

        await expect(storage.writeAsset('abc.png', new Uint8Array([1]))).rejects.toMatchObject({ code: 'notStored' })
        await expect(storage.removeGame('profile-1', 'game')).rejects.toMatchObject({ code: 'notStored' })
        await expect(storage.readManifest('profile-1', 'game')).rejects.toThrow(LibraryNotStoredError)
        await expect(storage.readManifest('profile-1', 'game')).rejects.toMatchObject({ code: 'notRead' })
        await expect(storage.listManifests('profile-1')).rejects.toMatchObject({ code: 'notRead' })
        await expect(storage.earlier.readChapter('game', 'chapter')).rejects.toMatchObject({ code: 'notRead' })
    })
})
