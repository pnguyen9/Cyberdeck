import { describe, expect, it } from 'vitest'
import { createStorageLanguageChoices } from '../src/platform/storageLanguageChoices'
import { memoryStorage } from './memoryStorage'

const refusingStorage = (): Storage => {
    throw new Error('Storage refused')
}

describe('language choices kept in a storage', () => {
    it('reads back the choice written under a key, the others staying missing', () => {
        const storage = memoryStorage()
        const choices = createStorageLanguageChoices(() => storage)

        choices.write('app:language', 'fr')

        expect(storage.getItem('app:language')).toBe('fr')
        expect([choices.read('app:language'), choices.isKept('app:language')]).toEqual(['fr', true])
        expect([choices.read('other:language'), choices.isKept('other:language')]).toEqual(['system', false])
    })

    it("reads the system's for what is no language we speak, which still counts as kept", () => {
        const storage = memoryStorage()

        storage.setItem('app:language', 'de')
        const choices = createStorageLanguageChoices(() => storage)

        expect([choices.read('app:language'), choices.isKept('app:language')]).toEqual(['system', true])
    })

    it("reads the system's from a storage that refuses, and writes nothing without failing", () => {
        const choices = createStorageLanguageChoices(refusingStorage)

        expect(() => choices.write('app:language', 'fr')).not.toThrow()
        expect([choices.read('app:language'), choices.isKept('app:language')]).toEqual(['system', false])
    })
})
