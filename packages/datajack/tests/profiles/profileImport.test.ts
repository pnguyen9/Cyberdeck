import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { describeError } from '../../src/i18n/errorSentences'
import { messagesIn } from '../../src/i18n/messages'
import type { Profile } from '../../src/model/profileStore'
import { useProfileImport } from '../../src/profiles/useProfileImport'
import { useProfilesStatus } from '../../src/profiles/useProfilesStatus'
import { device } from './profileFixtures'

afterEach(stopScopes)

const text = messagesIn('en').profile

/** The import over a device's profiles, read again on each refresh, with the exports it closed, in a language the test switches. */
function importOn(here: ReturnType<typeof device>) {
    const asked: string[] = []
    const language = ref<'en' | 'fr'>('en')
    const listed = ref<Profile[]>([])
    const status = useProfilesStatus({ messages: () => messagesIn(language.value).profile, describeError: error => describeError(error, language.value) })
    const profileImport = inScope(() => useProfileImport({
        store: here.store,
        transfer: here.transfer,
        locale: () => language.value,
        messages: () => messagesIn(language.value).profile,
        profiles: () => listed.value,
        refresh: async () => {
            listed.value = (await here.store.list()).profiles
        },
        closeExport: () => asked.push('close export'),
        status,
    }))

    return { profileImport, status, asked, language, listed }
}

/** A profile file as the player picks it. */
const pickedFile = (name: string, bytes: Uint8Array<ArrayBuffer>) => ({ name, arrayBuffer: () => Promise.resolve(bytes.buffer) })

describe('importing a profile file', () => {
    it('reads the file, names its profile with a free name, and imports it', async () => {
        const here = device()
        const sam = await here.store.create('Sam', null)
        const bytes = await here.transfer.exportFile(sam)
        const { profileImport, status, asked, listed } = importOn(here)

        const reading = profileImport.importFile(pickedFile('sam.zip', bytes))

        expect(asked).toEqual(['close export'])
        expect(profileImport.importing.value).toEqual({ step: 'reading' })
        await reading
        expect(profileImport.importQuestion.value).toMatchObject({
            takenNote: text.nameTakenUse({ takenName: 'Sam', freeName: 'Sam 2' }),
            confirmLabel: text.importNamed({ profileName: 'Sam 2' }),
        })
        expect(profileImport.canImport.value).toBe(true)
        profileImport.imported.name.value = ' '
        expect(profileImport.canImport.value).toBe(false)
        expect(profileImport.importQuestion.value?.confirmLabel).toBe(text.importNamed({ profileName: 'Sam' }))
        profileImport.imported.name.value = 'Sam 2'
        expect(profileImport.canCancelImport.value).toBe(true)
        const importingFile = profileImport.confirmImport()

        expect(profileImport.isImporting.value).toBe(true)
        expect(profileImport.canImport.value).toBe(false)
        expect(profileImport.canCancelImport.value).toBe(false)
        await importingFile
        expect(profileImport.canCancelImport.value).toBe(true)
        expect(profileImport.importing.value).toBeNull()
        expect(listed.value.map(profile => profile.name)).toEqual(['Sam', 'Sam 2'])
        expect(status.message.value).toBe(text.imported({ profileName: 'Sam 2', games: 0, saves: 0 }))
    })

    it('refuses a name another profile has, and imports nothing until another is typed', async () => {
        const here = device()
        const sam = await here.store.create('Sam', null)
        const { profileImport, status, listed } = importOn(here)

        await profileImport.importFile(pickedFile('sam.zip', await here.transfer.exportFile(sam)))
        profileImport.imported.name.value = 'Sam'
        await profileImport.confirmImport()
        expect(status.errorMessage.value).toBe(text.nameTaken({ name: 'Sam' }))
        expect(profileImport.importing.value?.step).toBe('name')
        expect(listed.value).toHaveLength(1)
        profileImport.imported.name.value = 'Samuel'
        expect(status.errorMessage.value).toBeNull()
        profileImport.cancelImport()
        expect(profileImport.importing.value).toBeNull()
    })

    it('says which file could not be read as a profile, and reads no file when none was picked', async () => {
        const { profileImport, status, asked, language } = importOn(device())

        await profileImport.importFile(undefined)
        expect(asked).toEqual([])
        await profileImport.importFile(pickedFile('notes.txt', new TextEncoder().encode('notes')))
        expect(profileImport.importing.value).toBeNull()
        expect(status.errorMessage.value).toMatch(/^notes\.txt: /)
        language.value = 'fr'
        expect(status.errorMessage.value).toMatch(/^notes\.txt\u00a0: /)
    })
})
