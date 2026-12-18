import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { GameLibrary } from '../../src/model/gameLibrary'
import { browserPinHasher } from '../../src/platform/browserPinHasher'
import { createProfileLocks } from '../../src/profiles/profileLocks'
import { createBrowserProfileStore } from '../../src/platform/storageProfileStore'
import { useCurrentProfile } from '../../src/profiles/useCurrentProfile'
import { memoryLibraryStorage } from '../library/memoryLibraryStorage'
import { memoryStorage } from '../memoryStorage'

afterEach(stopScopes)

/** A device's profiles, library and PINs in memory, and the profile playing on it. */
function deviceWithProfiles() {
    const storage = memoryStorage()
    let nextId = 1
    const store = createBrowserProfileStore(() => storage, () => `profile-${String(nextId++)}`, () => '2026-12-10T10:00:00.000Z')
    const library = new GameLibrary(memoryLibraryStorage().storage)
    const locks = createProfileLocks(() => storage, { now: () => 0, hasher: browserPinHasher, iterations: 1000 })
    const current = inScope(() => useCurrentProfile({ store, library, locks }))

    return { store, locks, current }
}

describe('the profile playing', () => {
    it('opens the profile played last directly', async () => {
        const { store, current } = deviceWithProfiles()
        const ada = await store.create('Ada', null)

        expect(current.isLoading.value).toBe(true)

        await current.openLast()
        expect(current.isLoading.value).toBe(false)
        expect(current.profile.value?.id).toBe(ada.id)
        expect(current.saveStore.value).not.toBeNull()
    })

    it('asks the PIN of the profile played last before it opens', async () => {
        const { store, locks, current } = deviceWithProfiles()
        const ada = await store.create('Ada', null)

        await locks.set(ada.id, '1234')

        await current.openLast()
        expect(current.profile.value).toBeNull()
        expect(current.entering.value).toBe(ada.id)

        current.choose(ada)
        expect(current.entering.value).toBeNull()
        expect(current.profile.value).toEqual(ada)
    })

    it('leaves the profile on switching, so that the next start shows the profiles screen', async () => {
        const { store, current } = deviceWithProfiles()

        await store.create('Ada', null)
        await current.openLast()

        current.switchProfile()
        expect(current.profile.value).toBeNull()
        expect(current.saveStore.value).toBeNull()
        await Promise.resolve()
        expect((await store.list()).lastUsedId).toBeNull()
    })

    it('leaves the choice to the profiles screen when the profiles cannot be read', async () => {
        const { store, current } = deviceWithProfiles()

        await store.create('Ada', null)
        store.list = () => Promise.reject(new Error('unreadable'))
        await current.openLast()
        expect(current.isLoading.value).toBe(false)
        expect(current.profile.value).toBeNull()
        expect(current.entering.value).toBeNull()
    })
})
