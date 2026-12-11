import { describe, expect, it } from 'vitest'
import type { DesktopBridge } from '../../electron/bridge'
import { createDesktopProjectStore } from '../../src/projects/desktopProjectStore'

/** A bridge no call reaches: reading an asset's address asks nothing of the main process. */
const silentBridge = { invoke: () => Promise.reject(new Error('Not expected')) } as unknown as DesktopBridge

describe('createDesktopProjectStore', () => {
    it('reaches a project\'s assets under the origin it is given', async () => {
        const store = createDesktopProjectStore(silentBridge, 'app://cyberdeck')

        expect(await store.assetUrl('project-1', 'asset-2')).toBe('app://cyberdeck/project-assets/project-1/asset-2')
    })
})
