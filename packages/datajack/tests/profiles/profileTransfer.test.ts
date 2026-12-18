import { describe, expect, it, vi } from 'vitest'
import { describeError } from '../../src/i18n/errorSentences'
import { createSampleRecord } from '../../src/library/sampleRecord'
import { readProfileFile } from '../../src/model/profileFile'
import { gameSettingsKey, lookKey, pinKey, profileLanguageKey, settingsKey } from '../../src/model/profileKeys'
import { device, gameArchive, pascalOn } from './profileFixtures'

describe('profile transfers', () => {
    it('carry a whole profile to another device: games, saves, progress, settings, look, language, samples and PIN', async () => {
        const home = device()
        const pascal = await pascalOn(home)
        const file = await home.transfer.exportFile(pascal, new Date('2026-11-19T10:00:00Z'))

        const away = device('away')

        await away.store.create('Alex', null)
        const contents = await readProfileFile(file)
        const outcome = await away.transfer.importFile(contents, 'Pascal', null)

        expect(contents.exportedAt).toEqual(new Date('2026-11-19T10:00:00Z'))
        expect(outcome).toEqual({ profile: expect.objectContaining({ id: 'away-2', name: 'Pascal' }), games: 1, saves: 2 })
        const id = outcome.profile.id

        expect((await away.library.list(id)).map(entry => `${entry.name} ${entry.release}`)).toEqual(['The Letter 1.0'])
        expect((await away.library.open('letter', id)).assetUrls.size).toBe(1)
        const saves = away.store.saveStore(id)

        expect((await saves.read('letter', '2'))?.game.id).toBe('letter')
        expect((await saves.read('gone', 'auto'))?.game.id).toBe('gone')
        expect((await saves.readProgress('letter'))?.endingIds).toEqual(['home'])
        expect([settingsKey(id), gameSettingsKey(id, 'letter'), lookKey(id), profileLanguageKey(id)].map(key => away.storage.getItem(key)))
            .toEqual(['{"textSpeed":3}', '{"textSpeed":1}', 'paper', 'fr'])
        expect(createSampleRecord(() => away.storage).read(id)).toEqual({ 'knee-deep': 'abc' })
        expect(away.locks.isLocked(id)).toBe(true)
        expect(await away.locks.check(id, '0000')).toEqual({ outcome: 'wrong', triesLeft: 4 })
        expect(await away.locks.check(id, '1234')).toEqual({ outcome: 'right' })
        // Imported, not chosen: the profile opening at the next start is still the one it was.
        expect((await away.store.list()).lastUsedId).toBe('away-1')
    })

    it('always add a new profile, even on the device they came from: the profile there is left as it is', async () => {
        const home = device()
        const pascal = await pascalOn(home)
        const file = await readProfileFile(await home.transfer.exportFile(pascal))

        await home.library.install(await gameArchive('Other', 'other'), pascal.id)

        const outcome = await home.transfer.importFile(file, 'Pascal 2', null)

        expect(outcome.profile.id).not.toBe(pascal.id)
        expect((await home.store.list()).profiles.map(profile => profile.name)).toEqual(['Pascal', 'Pascal 2'])
        expect((await home.library.list(pascal.id)).map(entry => entry.name)).toEqual(expect.arrayContaining(['Other', 'The Letter']))
        expect(await home.library.list(pascal.id)).toHaveLength(2)
        expect((await home.library.list(outcome.profile.id)).map(entry => entry.name)).toEqual(['The Letter'])
        expect([home.locks.isLocked(pascal.id), home.locks.isLocked(outcome.profile.id)]).toEqual([true, true])
    })

    it('import nothing when a part cannot be written: the new profile is removed again, the others left as they were', async () => {
        const home = device()
        const pascal = await pascalOn(home)
        const file = await readProfileFile(await home.transfer.exportFile(pascal))
        const saveStore = home.store.saveStore

        vi.spyOn(home.store, 'saveStore').mockImplementation(profileId => ({
            ...saveStore(profileId),
            writeProgress: () => Promise.resolve(false),
        }))

        const error = await home.transfer.importFile(file, 'Pascal 2', null).catch((caught: unknown) => caught)

        expect(describeError(error, 'en')).toBe('The progress of The Letter could not be written.')
        expect(describeError(error, 'fr')).toBe('La progression de The Letter n’a pas pu être enregistrée.')
        const { profiles } = await home.store.list()

        expect(profiles.map(profile => profile.name)).toEqual(['Pascal'])
        expect(home.storage.getItem(settingsKey('home-2'))).toBe(null)
        expect(home.locks.isLocked('home-2')).toBe(false)
        expect(await home.library.list('home-2')).toEqual([])
        expect((await home.library.list(pascal.id)).map(entry => entry.name)).toEqual(['The Letter'])
    })
    it('import nothing when the page\'s storage refuses the settings, saying so in the player\'s language', async () => {
        const home = device()
        const pascal = await pascalOn(home)
        const file = await readProfileFile(await home.transfer.exportFile(pascal))
        const setItem = home.storage.setItem.bind(home.storage)

        home.storage.setItem = (key, value) => {
            if (key.startsWith(settingsKey('home-2'))) {
                throw new DOMException('Full', 'QuotaExceededError')
            }
            setItem(key, value)
        }

        const error = await home.transfer.importFile(file, 'Pascal 2', null).catch((caught: unknown) => caught)

        expect(describeError(error, 'en')).toBe('The profile’s settings could not be written.')
        expect(describeError(error, 'fr')).toBe('Les réglages du profil n’ont pas pu être enregistrés.')
        expect((await home.store.list()).profiles.map(profile => profile.name)).toEqual(['Pascal'])
        expect(await home.library.list('home-2')).toEqual([])
    })

    it('import nothing when the page\'s storage refuses the PIN: the profile never comes unlocked', async () => {
        const home = device()
        const pascal = await pascalOn(home)
        const file = await readProfileFile(await home.transfer.exportFile(pascal))
        const setItem = home.storage.setItem.bind(home.storage)

        home.storage.setItem = (key, value) => {
            if (key === pinKey('home-2')) {
                throw new DOMException('Full', 'QuotaExceededError')
            }
            setItem(key, value)
        }

        const error = await home.transfer.importFile(file, 'Pascal 2', null).catch((caught: unknown) => caught)

        expect(describeError(error, 'en')).toBe('The profile’s PIN could not be written.')
        expect(describeError(error, 'fr')).toBe('Le code secret du profil n’a pas pu être enregistré.')
        expect((await home.store.list()).profiles.map(profile => profile.name)).toEqual(['Pascal'])
        expect(home.storage.getItem(settingsKey('home-2'))).toBe(null)
    })

    it('export what the page keeps as nothing when the storage refuses to read it', async () => {
        const home = device()
        const pascal = await pascalOn(home)
        const getItem = home.storage.getItem.bind(home.storage)

        home.storage.getItem = key => {
            if (key.startsWith(settingsKey(pascal.id)) || key === lookKey(pascal.id)) {
                throw new DOMException('Refused', 'SecurityError')
            }
            return getItem(key)
        }

        const contents = await readProfileFile(await home.transfer.exportFile(pascal))

        expect([contents.settings, contents.gameSettings, contents.look, contents.language]).toEqual([null, { letter: '' }, null, 'fr'])
    })

    it('remove a profile with what the page keeps for it, even when the storage refuses to remove part of it', async () => {
        const home = device()
        const pascal = await pascalOn(home)
        const removeItem = home.storage.removeItem.bind(home.storage)

        home.storage.removeItem = key => {
            if (key === lookKey(pascal.id)) {
                throw new DOMException('Refused', 'SecurityError')
            }
            removeItem(key)
        }
        await home.transfer.remove(pascal)

        expect((await home.store.list()).profiles).toEqual([])
        expect(home.locks.isLocked(pascal.id)).toBe(false)
        expect([settingsKey(pascal.id), gameSettingsKey(pascal.id, 'letter'), profileLanguageKey(pascal.id)].map(key => home.storage.getItem(key)))
            .toEqual([null, null, null])
    })
})
