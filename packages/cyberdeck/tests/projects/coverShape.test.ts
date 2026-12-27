import { describe, expect, it } from 'vitest'
import { coverShape } from '../../src/projects/coverShape'

describe('coverShape', () => {
    it('says nothing of a cover in 16:9 or within 5% of it', () => {
        expect(coverShape({ width: 1920, height: 1080 })).toBeNull()
        expect(coverShape({ width: 1960, height: 1080 })).toBeNull()
        expect(coverShape({ width: 1850, height: 1080 })).toBeNull()
    })

    it('gives the size of a cover over 5% off 16:9, wider or narrower', () => {
        expect(coverShape({ width: 2100, height: 1080 })).toEqual({ width: 2100, height: 1080 })
        expect(coverShape({ width: 1000, height: 1000 })).toEqual({ width: 1000, height: 1000 })
    })

    it('says nothing of a cover whose size is not known yet', () => {
        expect(coverShape({ width: 0, height: 0 })).toBeNull()
        expect(coverShape({ width: 1920, height: 0 })).toBeNull()
    })
})
