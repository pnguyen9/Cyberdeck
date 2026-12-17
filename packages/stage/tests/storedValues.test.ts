import { describe, expect, it } from 'vitest'
import {
    readStoredJson,
    readStoredText,
    removeStored,
    removeStoredStartingWith,
    writeStoredJson,
    writeStoredText,
} from '../src/platform/storedValues'
import { memoryStorage } from './memoryStorage'

const refusingStorage = (): Storage => {
    throw new Error('Storage refused')
}

describe('stored values', () => {
    it('reads back the JSON written under a key', () => {
        const storage = memoryStorage()

        expect(writeStoredJson(() => storage, 'settings', { volume: 0.5 })).toBe(true)

        expect(readStoredJson(() => storage, 'settings')).toEqual({ volume: 0.5 })
    })

    it('reads null for a missing key or text that is not JSON', () => {
        const storage = memoryStorage()

        storage.setItem('damaged', '{ not json')

        expect([readStoredJson(() => storage, 'missing'), readStoredJson(() => storage, 'damaged')]).toEqual([null, null])
    })

    it('reads nothing and reports writes as failed when storage refuses', () => {
        expect([
            readStoredText(refusingStorage, 'key'),
            readStoredJson(refusingStorage, 'key'),
            writeStoredText(refusingStorage, 'key', 'text'),
            writeStoredJson(refusingStorage, 'key', {}),
        ]).toEqual([null, null, false, false])
    })

    it('reports a write the storage turns down as failed', () => {
        const fullStorage = { setItem: () => {
            throw new Error('Quota exceeded')
        } }

        expect(writeStoredJson(() => fullStorage, 'key', { large: true })).toBe(false)
    })

    it('keeps text as written', () => {
        const storage = memoryStorage()

        writeStoredText(() => storage, 'language', 'fr')

        expect([readStoredText(() => storage, 'language'), storage.getItem('language')]).toEqual(['fr', 'fr'])
    })

    it('removes one key, or every key starting with a prefix, and nothing else', () => {
        const storage = memoryStorage()

        storage.setItem('saves:game:1', 'one')
        storage.setItem('saves:game:2', 'two')
        storage.setItem('settings', 'mine')
        removeStored(() => storage, 'saves:game:1')

        expect(storage.getItem('saves:game:1')).toBeNull()
        expect(storage.getItem('saves:game:2')).toBe('two')
        removeStoredStartingWith(() => storage, 'saves:')

        expect([storage.length, storage.getItem('settings')]).toEqual([1, 'mine'])
    })

    it('removes nothing, without failing, when storage refuses', () => {
        expect(() => {
            removeStored(refusingStorage, 'key')
            removeStoredStartingWith(refusingStorage, 'prefix:')
        }).not.toThrow()
    })
})
