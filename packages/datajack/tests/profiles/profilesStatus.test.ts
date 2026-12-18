import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { describeError } from '../../src/i18n/errorSentences'
import { messagesIn } from '../../src/i18n/messages'
import { ProfileFilesError, SaveFolderTakenError } from '../../src/model/profileStore'
import { useProfilesStatus } from '../../src/profiles/useProfilesStatus'

/** The profiles screen's status in a language the test switches. */
function statusIn() {
    const language = ref<'en' | 'fr'>('en')
    const status = useProfilesStatus({
        messages: () => messagesIn(language.value).profile,
        describeError: error => describeError(error, language.value),
    })

    return { status, language }
}

describe('the profiles screen\'s status', () => {
    it('says a refused name by its code, in the language shown', () => {
        const { status, language } = statusIn()

        expect(status.refusesName(' Sam ', ['Alex'])).toBe(false)
        expect(status.errorMessage.value).toBeNull()
        expect(status.refusesName(' Sam ', ['Sam'])).toBe(true)
        expect(status.errorMessage.value).toBe(messagesIn('en').profile.nameTaken({ name: 'Sam' }))
        language.value = 'fr'
        expect(status.errorMessage.value).toBe(messagesIn('fr').profile.nameTaken({ name: 'Sam' }))
    })

    it('says a folder another profile saves in by its code, and any other error as described', () => {
        const { status } = statusIn()

        status.report(new SaveFolderTakenError())
        expect(status.errorMessage.value).toBe(messagesIn('en').profile.folderTaken)
        status.report(new ProfileFilesError('profilesNotRead'))
        expect(status.errorMessage.value).toBe('The profiles couldn’t be read')
    })

    it('clears the last error and message before a change, and says the change\'s error', async () => {
        const { status } = statusIn()

        status.tell({ kind: 'removed', profileName: 'Sam' })
        expect(status.message.value).toBe(messagesIn('en').profile.removed({ profileName: 'Sam' }))
        await status.attempt(() => Promise.resolve())
        expect(status.message.value).toBeNull()
        await status.attempt(() => Promise.reject(new ProfileFilesError('folderNotChosen')))
        expect(status.errorMessage.value).toBe('Couldn’t use that folder')
        status.clearMessages()
        expect(status.errorMessage.value).toBeNull()
    })
})
