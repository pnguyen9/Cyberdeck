import { defaultPlayerSettings } from '@cyberdeck/stage'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { gameSettingsKey, settingsKey } from '../../src/model/profileKeys'
import { useGameSettings } from '../../src/play/useGameSettings'
import { memoryStorage } from '../memoryStorage'

afterEach(stopScopes)

/** The settings of the profile given, kept in a page storage held in memory. */
function settingsOver(profileId: string | null = 'ada') {
    const storage = memoryStorage()
    const profile = ref<string | null>(profileId)
    const settings = inScope(() => useGameSettings({ storage: () => storage, profileId: () => profile.value, keyboardLayout: () => null }))

    return { settings, storage, profile }
}

const stored = (storage: Storage, key: string) => JSON.parse(storage.getItem(key) ?? 'null') as { textSpeed?: number } | null

describe('the profile\'s and the games\' settings', () => {
    it('keeps the profile\'s settings under its key, and reads them again for another profile', async () => {
        const { settings, storage, profile } = settingsOver()

        settings.changeSettings({ ...settings.settings.value, textSpeed: 70 })
        await nextTick()
        expect(stored(storage, settingsKey('ada'))?.textSpeed).toBe(70)

        profile.value = 'grace'
        await nextTick()
        expect(settings.settings.value.textSpeed).toBe(defaultPlayerSettings(null).textSpeed)
    })

    it('plays a game without settings of its own with the profile\'s, and changes the profile\'s', async () => {
        const { settings, storage } = settingsOver()

        settings.loadGameSettings('letter', 'The Letter')
        expect(settings.gameSettingsOf.value).toEqual({ gameId: 'letter', gameName: 'The Letter', own: null })

        settings.changeGameSettings({ ...settings.gameSettings.value, textSpeed: 30 })
        await nextTick()
        expect(settings.settings.value.textSpeed).toBe(30)
        expect(storage.getItem(gameSettingsKey('ada', 'letter'))).toBeNull()
    })

    it('gives a game its own settings, starting from the profile\'s, and keeps them apart', () => {
        const { settings, storage } = settingsOver()

        settings.changeSettings({ ...settings.settings.value, textSpeed: 50 })
        settings.loadGameSettings('letter', 'The Letter')
        settings.chooseOwnSettings(true)
        expect(settings.gameSettingsOf.value?.own?.textSpeed).toBe(50)

        settings.changeGameSettings({ ...settings.gameSettings.value, textSpeed: 90 })
        expect(settings.gameSettings.value.textSpeed).toBe(90)
        expect(settings.settings.value.textSpeed).toBe(50)
        expect(stored(storage, gameSettingsKey('ada', 'letter'))?.textSpeed).toBe(90)
        expect(settings.settingsOf('letter').textSpeed).toBe(90)
        expect(settings.settingsOf('other').textSpeed).toBe(50)
    })

    it('sets a game\'s own settings aside while it uses the profile\'s, and brings them back', () => {
        const { settings, storage } = settingsOver()

        settings.loadGameSettings('letter', 'The Letter')
        settings.chooseOwnSettings(true)
        settings.changeGameSettings({ ...settings.gameSettings.value, textSpeed: 90 })

        settings.chooseOwnSettings(false)
        expect(settings.gameSettingsOf.value?.own).toBeNull()
        expect(storage.getItem(gameSettingsKey('ada', 'letter'))).toBeNull()
        expect(settings.settingsOf('letter').textSpeed).toBe(settings.settings.value.textSpeed)

        settings.chooseOwnSettings(true)
        expect(settings.gameSettings.value.textSpeed).toBe(90)
        expect(storage.getItem(`${gameSettingsKey('ada', 'letter')}:aside`)).toBeNull()
    })

    it('gives a game whose language was picked its own settings, unless it had set them aside', () => {
        const { settings } = settingsOver()

        settings.ownForLanguage('letter')
        expect(settings.hasOwn('letter')).toBe(true)
        settings.chooseOwn('letter', false)
        expect(settings.hasOwn('letter')).toBe(false)
        settings.ownForLanguage('letter')
        expect(settings.hasOwn('letter')).toBe(false)
        expect(settings.hasOwn('other')).toBe(false)
    })

    it('still counts a language picked by an earlier version over settings that version had set aside', () => {
        const { settings, storage } = settingsOver()

        storage.setItem(`${gameSettingsKey('ada', 'letter')}:aside`, JSON.stringify({ textSpeed: 90 }))
        settings.ownForLanguage('letter')
        expect(settings.hasOwn('letter')).toBe(true)
        expect(settings.settingsOf('letter').textSpeed).toBe(settings.settings.value.textSpeed)
    })

    it('gives the game open its own settings though the storage refuses them, the ones aside staying', () => {
        const { settings, storage } = settingsOver()

        settings.loadGameSettings('letter', 'The Letter')
        settings.chooseOwnSettings(true)
        settings.chooseOwnSettings(false)
        storage.setItem = () => {
            throw new Error('storage full')
        }
        settings.chooseOwnSettings(true)
        expect(settings.settingsOwner.value).toBe('game')
        expect(storage.getItem(`${gameSettingsKey('ada', 'letter')}:aside`)).not.toBeNull()
    })

    it('names whose settings the game plays with, and the game whose settings are open', () => {
        const { settings } = settingsOver()

        expect(settings.settingsScope.value).toBeNull()
        expect(settings.settingsOwner.value).toBe('profile')

        settings.loadGameSettings('letter', 'The Letter')
        expect(settings.settingsScope.value).toEqual({ gameName: 'The Letter', isOwn: false })
        expect(settings.settingsOwner.value).toBe('profile')

        settings.chooseOwnSettings(true)
        expect(settings.settingsScope.value).toEqual({ gameName: 'The Letter', isOwn: true })
        expect(settings.settingsOwner.value).toBe('game')
    })

    it('keeps nothing without a profile', () => {
        const { settings, storage } = settingsOver(null)

        settings.loadGameSettings('letter', 'The Letter')
        settings.chooseOwnSettings(true)
        expect(settings.gameSettingsOf.value?.own).toBeNull()
        expect(storage.length).toBe(0)
    })
})
