import { describe, expect, it } from 'vitest'
import { isHeavyPicture, isMadeOfPixels } from '../../src/model/pictureSize'

describe('a picture’s size', () => {
    it('is heavy past the pixels of a 4K screen, whatever the picture’s shape', () => {
        expect(isHeavyPicture({ width: 1920, height: 1080 })).toBe(false)
        expect(isHeavyPicture({ width: 3840, height: 2160 })).toBe(false)
        expect(isHeavyPicture({ width: 6000, height: 1080 })).toBe(false)
        expect(isHeavyPicture({ width: 3841, height: 2160 })).toBe(true)
        expect(isHeavyPicture({ width: 3000, height: 4000 })).toBe(true)
    })

    it('counts for pictures made of pixels, not for an SVG or another kind of file', () => {
        expect(['image/png', 'image/avif', 'image/svg+xml', 'audio/ogg', ''].map(isMadeOfPixels)).toEqual([true, true, false, false, false])
    })
})
