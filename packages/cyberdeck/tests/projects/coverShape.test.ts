import { describe, expect, it } from 'vitest'
import { coverShape } from '../../src/projects/coverShape'

describe('coverShape', () => {
    it('says nothing of a cover in 16:9 or within 5% of it', () => {
        expect(coverShape(1920, 1080)).toBeNull()
        expect(coverShape(1960, 1080)).toBeNull()
        expect(coverShape(1850, 1080)).toBeNull()
    })

    it('gives the size of a cover over 5% off 16:9, wider or narrower', () => {
        expect(coverShape(2100, 1080)).toEqual({ width: 2100, height: 1080 })
        expect(coverShape(1000, 1000)).toEqual({ width: 1000, height: 1000 })
    })

    it('says nothing of a cover whose size is not known yet', () => {
        expect(coverShape(0, 0)).toBeNull()
        expect(coverShape(1920, 0)).toBeNull()
    })
})
