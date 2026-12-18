import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { describeError } from '../../src/i18n/errorSentences'
import { messagesIn } from '../../src/i18n/messages'
import type { Profile } from '../../src/model/profileStore'
import { useProfileExport } from '../../src/profiles/useProfileExport'
import { useProfilesStatus } from '../../src/profiles/useProfilesStatus'
import { device } from './profileFixtures'

afterEach(stopScopes)

const text = messagesIn('en').profile

/** The export over a device's profiles, with what it asked of the links, the PIN and the screen. */
function exportOn(here: ReturnType<typeof device>, profiles: Profile[]) {
    const asked: string[] = []
    const status = useProfilesStatus({ messages: () => text, describeError: error => describeError(error, 'en') })
    const listed = ref(profiles)
    const dependencies = {
        locks: here.locks,
        transfer: here.transfer,
        locale: () => 'en' as const,
        messages: () => text,
        profiles: () => listed.value,
        withPin: (profile: Profile, action: () => Promise<void>) => {
            asked.push(`pin of ${profile.name}`)
            void action()
        },
        status,
        focusSaveLink: () => asked.push('focus save link'),
        fileLinks: {
            urlOf: (bytes: Uint8Array) => {
                asked.push(`link of ${String(bytes.length > 0)}`)
                return `blob:${String(asked.length)}`
            },
            free: (url: string) => asked.push(`free ${url}`),
        },
    }

    return { dependencies, asked, status }
}

describe('exporting a profile', () => {
    it('makes the profile\'s file after its PIN, offers it to save, and frees its link once closed', async () => {
        const here = device()
        const sam = await here.store.create('Sam', null)
        const { dependencies, asked } = exportOn(here, [sam])
        const profileExport = inScope(() => useProfileExport(dependencies))

        profileExport.exportProfile(sam)
        expect(profileExport.exported.value).toMatchObject({ profileId: sam.id, fileName: expect.stringContaining('Sam') as string, url: null })
        expect(profileExport.fileToSave.value).toBeNull()
        expect(profileExport.exportReady.value).toBeNull()
        await vi.waitFor(() => expect(profileExport.exportReady.value).toBe(text.exportReady({ profileName: 'Sam' })))
        expect(profileExport.fileToSave.value).toEqual({ url: 'blob:2', fileName: profileExport.exported.value?.fileName })
        expect(asked).toEqual(['pin of Sam', 'link of true', 'focus save link'])
        profileExport.closeExport()
        expect(profileExport.exported.value).toBeNull()
        expect(asked.at(-1)).toBe('free blob:2')
    })

    it('frees the link of a file made after another export began', async () => {
        const here = device()
        const sam = await here.store.create('Sam', null)
        const alex = await here.store.create('Alex', null)
        const { dependencies, asked } = exportOn(here, [sam, alex])
        const profileExport = inScope(() => useProfileExport(dependencies))

        profileExport.exportProfile(sam)
        profileExport.exportProfile(alex)
        await vi.waitFor(() => expect(profileExport.exportReady.value).toBe(text.exportReady({ profileName: 'Alex' })))
        expect(profileExport.exported.value?.profileId).toBe(alex.id)
        expect(asked.filter(step => step.startsWith('free '))).toHaveLength(1)
    })

    it('says which profile could not be exported, and frees the link offered when the screen goes', async () => {
        const here = device()
        const sam = await here.store.create('Sam', null)
        const diskFull = new Error('disk full')
        const failing = exportOn({ ...here, transfer: { ...here.transfer, exportFile: () => Promise.reject(diskFull) } }, [sam])
        const failed = inScope(() => useProfileExport(failing.dependencies))

        failed.exportProfile(sam)
        await vi.waitFor(() => expect(failing.status.errorMessage.value).toBe(text.exportFailed({ profileName: 'Sam', error: describeError(diskFull, 'en') })))
        expect(failed.exported.value).toBeNull()

        const working = exportOn(here, [sam])
        const scope = effectScope()
        const offered = scope.run(() => useProfileExport(working.dependencies))

        offered?.exportProfile(sam)
        await vi.waitFor(() => expect(offered?.fileToSave.value).not.toBeNull())
        scope.stop()
        expect(working.asked.at(-1)).toBe('free blob:2')
    })
})
