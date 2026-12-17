import { describe, expect, it } from 'vitest'
import { lookKeysOf } from '../../src/profiles/profileKeys'

describe('the look keys', () => {
    it('read the profile’s own look first, then the device’s, and only the device’s with no profile chosen', () => {
        expect(lookKeysOf('pascal')).toEqual(['datajack:look:pascal', 'datajack:look'])
        expect(lookKeysOf(null)).toEqual(['datajack:look'])
    })
})
