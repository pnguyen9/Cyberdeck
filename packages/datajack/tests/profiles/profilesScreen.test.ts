import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { describeError } from '../../src/i18n/errorMessages'
import { profileMessages } from '../../src/i18n/profileMessages'
import { GameLibrary } from '../../src/library/gameLibrary'
import { createSampleRecord } from '../../src/library/sampleShelf'
import { createProfileTransfer } from '../../src/profiles/profileTransfer'
import { browserPinHasher } from '../../src/platform/browserPinHasher'
import { createProfileLocks } from '../../src/profiles/profileLocks'
import { createBrowserProfileStore, type Profile } from '../../src/profiles/profileStore'
import { useProfilesScreen } from '../../src/profiles/useProfilesScreen'
import { memoryLibraryStorage } from '../library/memoryLibraryStorage'
import { memoryStorage } from '../memoryStorage'

afterEach(stopScopes)

const text = profileMessages.en

/** A device's profiles, library and page storage, all in memory, with few rounds hashing PINs. */
function device() {
    const storage = memoryStorage()
    let nextId = 1
    const store = createBrowserProfileStore(() => storage, () => `profile-${String(nextId++)}`, () => '2026-12-10T10:00:00.000Z')
    const library = new GameLibrary(memoryLibraryStorage().storage)
    const locks = createProfileLocks(() => storage, { now: () => 0, hasher: browserPinHasher, iterations: 1000 })
    const transfer = createProfileTransfer({
        store,
        library,
        locks,
        samples: createSampleRecord(() => storage),
        storage: () => storage,
        now: () => new Date('2026-12-10T10:00:00Z'),
    })

    return { storage, store, locks, transfer }
}

/** The profiles screen over a device, with what it asked of the screen and the links, and the profiles chosen. */
function profilesScreenOn(here: ReturnType<typeof device>, entering: string | null = null) {
    const asked: string[] = []
    const chosen: Profile[] = []
    const screen = inScope(() => useProfilesScreen({
        ...here,
        entering,
        locale: () => 'en',
        messages: () => text,
        describeError: error => describeError(error, 'en'),
        chosen: profile => chosen.push(profile),
        screen: {
            focusNewName: () => asked.push('focus new name'),
            focusSaveLink: () => asked.push('focus save link'),
        },
        fileLinks: {
            urlOf: bytes => {
                asked.push(`link of ${String(bytes.length > 0)}`)
                return 'blob:profile'
            },
            free: url => asked.push(`free ${url}`),
        },
        nextFrame: callback => callback(),
    }))

    return { screen, asked, chosen }
}

describe('the profiles screen', () => {
    it('asks for the first profile, and creates it to play as', async () => {
        const { screen, asked, chosen } = profilesScreenOn(device())

        await screen.load()
        expect(asked).toEqual(['focus new name'])
        expect(screen.newProfileTitle.value).toBe(text.createYourProfile)
        expect(screen.newProfileHint.value).toBe(`${text.profileKeepsSaves}. ${text.opensDirectly}`)
        expect(screen.canCreate.value).toBe(false)
        screen.newProfile.name.value = '  '
        expect(screen.canCreate.value).toBe(false)
        screen.newProfile.name.value = 'Sam'
        expect(screen.canCreate.value).toBe(true)
        await screen.create()
        expect(chosen.map(profile => profile.name)).toEqual(['Sam'])
    })

    it('refuses a name taken in the player\'s language, before the store does', async () => {
        const here = device()

        await here.store.create('Sam', null)
        const { screen, chosen } = profilesScreenOn(here)

        await screen.load()
        expect(screen.newProfileHint.value).toBeNull()
        screen.newProfile.name.value = ' Sam '
        await screen.create()
        expect(screen.errorMessage.value).toBe(text.nameTaken('Sam'))
        expect(chosen).toEqual([])
    })

    it('asks for the PIN of a locked profile before opening it, and opens the profile played last once it is entered', async () => {
        const here = device()
        const sam = await here.store.create('Sam', null)

        await here.locks.set(sam.id, '1234')
        const { screen, chosen } = profilesScreenOn(here, sam.id)

        await screen.load()
        expect(screen.rows.value[0]).toMatchObject({ isLocked: true, isLastUsed: true })
        expect(screen.pinAsked.value).toMatchObject({ profile: { id: sam.id }, purpose: 'enter' })
        expect(chosen).toEqual([])
        screen.pinDone(null)
        await vi.waitFor(() => expect(chosen.map(profile => profile.id)).toEqual([sam.id]))
    })

    it('renames a profile, and asks before removing one, saying what goes with it', async () => {
        const here = device()
        const sam = await here.store.create('Sam', null)
        const { screen } = profilesScreenOn(here)

        await screen.load()
        screen.startRename(sam)
        expect(screen.renaming.value).toEqual({ id: sam.id, name: 'Sam' })

        if (screen.renaming.value !== null) {
            screen.renaming.value.name = 'Alex'
        }
        await screen.confirmRename()
        expect(screen.renaming.value).toBeNull()
        expect(screen.rows.value.map(row => row.profile.name)).toEqual(['Alex'])

        const row = screen.rows.value[0]

        expect(row?.removeQuestion).toBe(`${text.confirmRemove('Alex')} ${text.savesDeleted} ${text.exportFirst}`)
        screen.askRemove(row?.profile ?? sam)
        expect(screen.removingId.value).toBe(sam.id)
        await screen.confirmRemove(row?.profile ?? sam)
        expect(screen.rows.value).toEqual([])
        expect(screen.message.value).toBe(text.removed('Alex'))
    })

    it('removes a profile and lists the others when the storage refuses to remove what it keeps beside the profile', async () => {
        const here = device()
        const sam = await here.store.create('Sam', null)

        await here.store.create('Alex', null)
        here.storage.removeItem = () => {
            throw new DOMException('Refused', 'SecurityError')
        }
        const { screen } = profilesScreenOn(here)

        await screen.load()
        screen.askRemove(sam)
        await screen.confirmRemove(sam)
        expect(screen.errorMessage.value).toBeNull()
        expect(screen.removingId.value).toBeNull()
        expect(screen.rows.value.map(row => row.profile.name)).toEqual(['Alex'])
        expect(screen.message.value).toBe(text.removed('Sam'))
    })

    it('exports a profile to a file offered to save, then imports it under a free name', async () => {
        const here = device()
        const sam = await here.store.create('Sam', null)
        const { screen, asked } = profilesScreenOn(here)

        await screen.load()
        screen.exportProfile(sam)
        expect(screen.exported.value).toMatchObject({ profileId: sam.id, fileName: expect.stringContaining('Sam') as string, url: null })
        expect(screen.fileToSave.value).toBeNull()
        await vi.waitFor(() => expect(screen.exportReady.value).toBe(text.exportReady('Sam', false)))
        expect(screen.fileToSave.value).toEqual({ url: expect.stringContaining('blob:') as string, fileName: screen.exported.value?.fileName })
        expect(asked).toEqual(['link of true', 'focus save link'])
        const bytes = await here.transfer.exportFile(sam)

        const reading = screen.importFile({ name: 'sam.zip', arrayBuffer: () => Promise.resolve(bytes.buffer) })

        expect(asked).toContain('free blob:profile')
        expect(screen.importing.value).toEqual({ step: 'reading' })
        await reading
        expect(screen.importQuestion.value).toMatchObject({
            takenNote: text.nameTakenUse('Sam', 'Sam 2'),
            confirmLabel: text.importNamed('Sam 2'),
        })
        expect(screen.canImport.value).toBe(true)
        screen.imported.name.value = ' '
        expect(screen.canImport.value).toBe(false)
        screen.imported.name.value = 'Sam 2'
        expect(screen.canCancelImport.value).toBe(true)
        const importingFile = screen.confirmImport()

        expect(screen.canImport.value).toBe(false)
        expect(screen.canCancelImport.value).toBe(false)
        await importingFile
        expect(screen.canCancelImport.value).toBe(true)
        expect(screen.importing.value).toBeNull()
        expect(screen.rows.value.map(row => row.profile.name)).toEqual(['Sam', 'Sam 2'])
        expect(screen.message.value).toBe(text.imported('Sam 2', 0, 0))
    })

    it('says which file could not be read as a profile', async () => {
        const { screen } = profilesScreenOn(device())

        await screen.load()
        await screen.importFile({ name: 'notes.txt', arrayBuffer: () => Promise.resolve(new TextEncoder().encode('notes').buffer) })
        expect(screen.importing.value).toBeNull()
        expect(screen.errorMessage.value).toMatch(/^notes\.txt: /)
    })
})
