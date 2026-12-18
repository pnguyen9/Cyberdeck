import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { describeError } from '../../src/i18n/errorSentences'
import { messagesIn } from '../../src/i18n/messages'
import { GameLibrary } from '../../src/model/gameLibrary'
import { createSampleRecord } from '../../src/library/sampleRecord'
import { createProfileTransfer } from '../../src/profiles/profileTransfer'
import { browserPinHasher } from '../../src/platform/browserPinHasher'
import { createProfileLocks } from '../../src/profiles/profileLocks'
import { ProfileFilesError, SaveFolderTakenError, type Profile, type ProfileStore } from '../../src/model/profileStore'
import { createBrowserProfileStore } from '../../src/platform/storageProfileStore'
import { useProfilesScreen } from '../../src/profiles/useProfilesScreen'
import type { SaveFolderChange } from '../../shared/saveFolderChange'
import { memoryLibraryStorage } from '../library/memoryLibraryStorage'
import { memoryStorage } from '../memoryStorage'

afterEach(stopScopes)

const text = messagesIn('en').profile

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
    const language = ref<'en' | 'fr'>('en')
    const screen = inScope(() => useProfilesScreen({
        ...here,
        entering,
        locale: () => language.value,
        messages: () => messagesIn(language.value).profile,
        describeError: error => describeError(error, language.value),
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

    return { screen, asked, chosen, language }
}

/**
 * The device's store as the desktop's, choosing folders: each folder asked for is the next one
 * given, null when none is left, and moving the saves answers with the counts given, unless another
 * profile saves in the folder.
 */
function choosingFolders(here: ReturnType<typeof device>, chosenFolders: (string | null)[], change: SaveFolderChange) {
    const folders = new Map<string, string>()
    const store: ProfileStore = {
        ...here.store,
        choosesSaveFolder: true,
        list: async () => {
            const listed = await here.store.list()

            return { ...listed, profiles: listed.profiles.map(profile => ({ ...profile, saveFolder: folders.get(profile.id) ?? null })) }
        },
        chooseFolder: () => Promise.resolve(chosenFolders.shift() ?? null),
        changeSaveFolder: (profileId, saveFolder) => {
            if ([...folders.values()].includes(saveFolder)) {
                return Promise.reject(new SaveFolderTakenError())
            }
            folders.set(profileId, saveFolder)
            return Promise.resolve(change)
        },
    }

    return { ...here, store }
}

describe('the profiles screen', () => {
    it('asks for the first profile, and creates it to play as', async () => {
        const { screen, asked, chosen } = profilesScreenOn(device())

        await screen.load()
        expect(asked).toEqual(['focus new name'])
        expect(screen.newProfileTitle.value).toBe(text.createYourProfile)
        expect(screen.newProfileHint.value).toBe('Your profile keeps your saves. Datajack opens it directly next time.')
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
        const { screen, chosen, language } = profilesScreenOn(here)

        await screen.load()
        expect(screen.newProfileHint.value).toBeNull()
        screen.newProfile.name.value = ' Sam '
        await screen.create()
        expect(screen.errorMessage.value).toBe(text.nameTaken({ name: 'Sam' }))
        expect(chosen).toEqual([])
        language.value = 'fr'
        expect(screen.errorMessage.value).toBe(messagesIn('fr').profile.nameTaken({ name: 'Sam' }))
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

    it('says why the profiles could not be read, over a screen offering to create one', async () => {
        const here = device()
        const { screen, asked } = profilesScreenOn({ ...here, store: { ...here.store, list: () => Promise.reject(new ProfileFilesError('profilesNotRead')) } })

        await screen.load()
        expect(screen.isLoaded.value).toBe(true)
        expect(screen.errorMessage.value).toBe('The profiles couldn’t be read')
        expect(asked).toEqual(['focus new name'])
    })

    it('says why a folder could not be picked for a new profile', async () => {
        const here = device()
        const { screen } = profilesScreenOn({
            ...here,
            store: { ...here.store, chooseFolder: () => Promise.reject(new ProfileFilesError('folderNotChosen')) },
        })

        await screen.load()
        await screen.newProfile.pickFolder()
        expect(screen.newProfile.folder.value).toBeNull()
        expect(screen.errorMessage.value).toBe('Couldn’t use that folder')
    })

    it('says which file could not be read as a profile', async () => {
        const { screen, language } = profilesScreenOn(device())

        await screen.load()
        await screen.importFile({ name: 'notes.txt', arrayBuffer: () => Promise.resolve(new TextEncoder().encode('notes').buffer) })
        expect(screen.importing.value).toBeNull()
        expect(screen.errorMessage.value).toMatch(/^notes\.txt: /)
        language.value = 'fr'
        expect(screen.errorMessage.value).toMatch(/^notes\.txt\u00a0: /)
    })
})

describe('the profiles screen, renaming and removing', () => {
    it('renames a profile, and asks before removing one, saying what goes with it', async () => {
        const here = device()
        const sam = await here.store.create('Sam', null)
        const { screen, language } = profilesScreenOn(here)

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

        expect(row?.removeQuestion).toBe(`${text.confirmRemove({ profileName: 'Alex' })} ${text.savesDeleted} ${text.exportFirst}`)
        screen.askRemove(row?.profile ?? sam)
        expect(screen.removingId.value).toBe(sam.id)
        await screen.confirmRemove(row?.profile ?? sam)
        expect(screen.rows.value).toEqual([])
        expect(screen.message.value).toBe(text.removed({ profileName: 'Alex' }))
        language.value = 'fr'
        expect(screen.message.value).toBe(messagesIn('fr').profile.removed({ profileName: 'Alex' }))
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
        expect(screen.message.value).toBe(text.removed({ profileName: 'Sam' }))
    })
})

describe('the profiles screen, exporting and importing', () => {
    it('exports a profile to a file offered to save, then imports it under a free name', async () => {
        const here = device()
        const sam = await here.store.create('Sam', null)
        const { screen, asked } = profilesScreenOn(here)

        await screen.load()
        screen.exportProfile(sam)
        expect(screen.exported.value).toMatchObject({ profileId: sam.id, fileName: expect.stringContaining('Sam') as string, url: null })
        expect(screen.fileToSave.value).toBeNull()
        await vi.waitFor(() => expect(screen.exportReady.value).toBe(text.exportReady({ profileName: 'Sam' })))
        expect(screen.fileToSave.value).toEqual({ url: expect.stringContaining('blob:') as string, fileName: screen.exported.value?.fileName })
        expect(asked).toEqual(['link of true', 'focus save link'])
        const bytes = await here.transfer.exportFile(sam)

        const reading = screen.importFile({ name: 'sam.zip', arrayBuffer: () => Promise.resolve(bytes.buffer) })

        expect(asked).toContain('free blob:profile')
        expect(screen.importing.value).toEqual({ step: 'reading' })
        await reading
        expect(screen.importQuestion.value).toMatchObject({
            takenNote: text.nameTakenUse({ takenName: 'Sam', freeName: 'Sam 2' }),
            confirmLabel: text.importNamed({ profileName: 'Sam 2' }),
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
        expect(screen.message.value).toBe(text.imported({ profileName: 'Sam 2', games: 0, saves: 0 }))
    })
})

describe('the profiles screen, save folders', () => {
    it('says the first profile keeps its saves in a folder of the player\'s choice, where the device lets them choose one', async () => {
        const { screen } = profilesScreenOn(choosingFolders(device(), [], { moved: 0, keptInNewFolder: 0 }))

        await screen.load()
        expect(screen.newProfileHint.value).toBe('Your profile keeps your saves in a folder of your choice. Datajack opens it directly next time.')
    })

    it('moves a profile\'s saves to the folder chosen, after its PIN, saying how many moved and how many were kept', async () => {
        const plain = device()
        const sam = await plain.store.create('Sam', null)

        await plain.locks.set(sam.id, '1234')
        const folderAnswers = [null, '/saves/sam']
        const here = choosingFolders(plain, folderAnswers, { moved: 2, keptInNewFolder: 1 })
        const { screen } = profilesScreenOn(here)

        await screen.load()
        screen.changeFolder(sam)
        expect(screen.pinAsked.value).toMatchObject({ profile: { id: sam.id }, purpose: 'confirm' })
        await Promise.resolve()
        expect(folderAnswers).toHaveLength(2)
        screen.pinDone(null)
        await vi.waitFor(() => expect(folderAnswers).toHaveLength(1))
        expect(screen.message.value).toBeNull()
        screen.changeFolder(sam)
        screen.pinDone(null)
        const moved = [text.nowSavesIn({ profileName: 'Sam', folder: '/saves/sam' }), text.savesMoved({ count: 2 }), text.savesKept({ count: 1 })]

        await vi.waitFor(() => expect(screen.message.value).toBe(moved.join(' ')))
        expect(screen.rows.value[0]?.profile.saveFolder).toBe('/saves/sam')
    })

    it('says only where the saves go when none moved or were kept, and refuses a folder another profile saves in', async () => {
        const plain = device()
        const sam = await plain.store.create('Sam', null)
        const alex = await plain.store.create('Alex', null)
        const here = choosingFolders(plain, ['/saves/sam', '/saves/sam'], { moved: 0, keptInNewFolder: 0 })
        const { screen } = profilesScreenOn(here)

        await screen.load()
        screen.changeFolder(sam)
        await vi.waitFor(() => expect(screen.message.value).toBe(text.nowSavesIn({ profileName: 'Sam', folder: '/saves/sam' })))
        screen.changeFolder(alex)
        await vi.waitFor(() => expect(screen.errorMessage.value).toBe(text.folderTaken))
        expect(screen.message.value).toBeNull()
        expect(screen.rows.value.map(row => row.profile.saveFolder)).toEqual(['/saves/sam', null])
    })
})
