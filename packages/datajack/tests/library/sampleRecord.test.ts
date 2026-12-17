import { describe, expect, it } from 'vitest'
import { createSampleRecord } from '../../src/library/sampleRecord'
import { memoryStorage } from '../memoryStorage'

describe('the shelf\'s record of samples', () => {
    it('remembers what it installed, profile by profile and sample by sample, and shrugs at storage that fails', () => {
        const storage = memoryStorage()
        const record = createSampleRecord(() => storage)

        record.write('sam', 'knee-deep', 'abc')
        record.write('sam', 'pairs', 'def')
        record.write('alex', 'pairs', 'older')
        expect(createSampleRecord(() => storage).read('sam')).toEqual({ 'knee-deep': 'abc', pairs: 'def' })
        expect(record.read('alex')).toEqual({ pairs: 'older' })

        storage.setItem('datajack:samples', 'not json')
        expect(record.read('sam')).toEqual({})

        const failing = createSampleRecord(() => { throw new Error('blocked') })

        expect(failing.read('sam')).toEqual({})
        expect(() => failing.write('sam', 'pairs', 'def')).not.toThrow()
    })

    it('reads the record of an earlier Datajack for a profile with none of its own, as its games went to every profile', () => {
        const storage = memoryStorage()

        storage.setItem('datajack:samples', JSON.stringify({ pairs: 'abc' }))
        const record = createSampleRecord(() => storage)

        expect(record.read('sam')).toEqual({ pairs: 'abc' })

        record.write('sam', 'knee-deep', 'def')
        expect([record.read('sam'), record.read('alex')]).toEqual([{ pairs: 'abc', 'knee-deep': 'def' }, { pairs: 'abc' }])
    })

    it('gives the record of an earlier Datajack to profiles that received its games, then drops it: a new profile starts with none', () => {
        const storage = memoryStorage()

        storage.setItem('datajack:samples', JSON.stringify({ pairs: 'abc', sam: { 'knee-deep': 'def' } }))
        const record = createSampleRecord(() => storage)

        record.adoptEarlier(['sam', 'alex'])

        expect([record.read('sam'), record.read('alex'), record.read('kim')]).toEqual([{ 'knee-deep': 'def' }, { pairs: 'abc' }, {}])
    })
})
