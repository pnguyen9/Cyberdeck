import { describe, expect, it } from 'vitest'
import { messagesIn } from '../../src/i18n/messages'
import { describeProfilesProblem, folderChangedSentence, pinOutcomeSentence, pinProblemSentence, removeQuestionSentence } from '../../src/i18n/profileSentences'
import { WAIT_SECONDS } from '../../src/model/profileLocks'
import { MAXIMUM_PROFILE_NAME_LENGTH } from '../../shared/profileNames'

const text = messagesIn('en').profile
const pinText = messagesIn('en').pin

describe('profile sentences', () => {
    it('ask before removing a profile, saying where its saves go', () => {
        expect(removeQuestionSentence(text, { name: 'Sam', saveFolder: null }))
            .toBe(`${text.confirmRemove({ profileName: 'Sam' })} ${text.savesDeleted} ${text.exportFirst}`)
        expect(removeQuestionSentence(text, { name: 'Sam', saveFolder: '/saves' }))
            .toBe(`${text.confirmRemove({ profileName: 'Sam' })} ${text.savesStayIn({ folder: '/saves' })} ${text.exportFirst}`)
    })

    it('tell a folder change, with the saves moved and kept only when there are some', () => {
        const report = { kind: 'folderChanged', profileName: 'Sam', folder: '/saves', moved: 0, keptInNewFolder: 0 } as const
        const nowSavesIn = text.nowSavesIn({ profileName: 'Sam', folder: '/saves' })

        expect(folderChangedSentence(text, report)).toBe(nowSavesIn)
        expect(folderChangedSentence(text, { ...report, moved: 2, keptInNewFolder: 1 }))
            .toBe(`${nowSavesIn} ${text.savesMoved({ count: 2 })} ${text.savesKept({ count: 1 })}`)
    })

    it('word an export that failed with the error behind it', () => {
        expect(describeProfilesProblem(text, { kind: 'exportFailed', profileName: 'Sam', error: 'disk full' }, String))
            .toBe(text.exportFailed({ profileName: 'Sam', error: 'disk full' }))
    })

    it('word a refused name by its problem, and a taken folder, in the player\'s language', () => {
        const french = messagesIn('fr').profile

        expect(describeProfilesProblem(french, { kind: 'nameRefused', problem: 'length', name: '' }, String))
            .toBe(french.nameLength({ maximumLength: MAXIMUM_PROFILE_NAME_LENGTH }))
        expect(describeProfilesProblem(french, { kind: 'nameRefused', problem: 'taken', name: 'Sam' }, String)).toBe(french.nameTaken({ name: 'Sam' }))
        expect(describeProfilesProblem(french, { kind: 'folderTaken' }, String)).toBe(french.folderTaken)
    })

    it('word what the PIN dialog did and what went wrong in it', () => {
        expect(pinOutcomeSentence(pinText, { kind: 'pinChanged', profileName: 'Sam' })).toBe(pinText.changed({ profileName: 'Sam' }))
        expect(pinProblemSentence(pinText, { kind: 'wrong', triesLeft: 2 })).toBe(pinText.wrong({ triesLeft: 2, waitSeconds: WAIT_SECONDS[0] }))
    })

    it('name the profile in French without « de », which a name opening with a vowel would need elided', () => {
        const frenchPin = messagesIn('fr').pin

        expect(frenchPin.pinOf({ profileName: 'Ana' })).toBe('Code secret du profil Ana')
        expect(frenchPin.toConfirm({ profileName: 'Ana' })).toBe('Saisissez le code secret du profil Ana pour continuer.')
        expect(pinOutcomeSentence(frenchPin, { kind: 'pinChanged', profileName: 'Élodie' })).toBe('Le code secret du profil Élodie a été changé.')
        expect(pinOutcomeSentence(frenchPin, { kind: 'pinRemoved', profileName: 'Hugo' })).toBe('Le code secret du profil Hugo a été supprimé.')
    })
})
