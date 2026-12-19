import { describe, expect, it } from 'vitest'
import { createSpriteFeet, drawnBoxOfPixels, feetOfPixels, WHOLE_PICTURE, type PixelReader } from '../src/player/spriteFeet'

/** A picture as RGBA pixels, transparent but for the rows and columns given, drawn fully opaque. */
function picture(width: number, height: number, drawn: (column: number, row: number) => boolean): Uint8ClampedArray {
    const pixels = new Uint8ClampedArray(width * height * 4)

    for (let row = 0; row < height; row++) {
        for (let column = 0; column < width; column++) {
            if (drawn(column, row)) {
                pixels[(row * width + column) * 4 + 3] = 255
            }
        }
    }
    return pixels
}

describe('a sprite\'s feet', () => {
    it('are the bottom edge of a picture drawn to its last row', () => {
        expect(feetOfPixels(picture(40, 100, (column, row) => row >= 10 && column > 10 && column < 30), 40, 100)).toBe(1)
    })

    it('are the bottom of the lowest drawn row, as a share of the height, with room below them', () => {
        // As the battle sample's creatures: 810 high, feet near 470.
        expect(feetOfPixels(picture(64, 81, (column, row) => row >= 5 && row < 47 && column > 20 && column < 44), 64, 81)).toBeCloseTo(47 / 81)
    })

    it('pass over a few stray pixels and a faint shadow below them', () => {
        const pixels = picture(100, 100, (column, row) => row < 60 && column > 30 && column < 70)

        pixels[(95 * 100 + 50) * 4 + 3] = 255
        pixels[(95 * 100 + 51) * 4 + 3] = 255

        for (let column = 20; column < 80; column++) {
            pixels[(70 * 100 + column) * 4 + 3] = 20
        }
        expect(feetOfPixels(pixels, 100, 100)).toBeCloseTo(0.6)
    })

    it('are the bottom edge of a picture with nothing drawn', () => {
        expect(feetOfPixels(picture(10, 10, () => false), 10, 10)).toBe(1)
    })
})

describe('the sprites\' feet of an application', () => {
    it('reads each picture once, and knows its feet from then on', async () => {
        const read: string[] = []
        const reader: PixelReader = url => {
            read.push(url)
            return Promise.resolve({ pixels: picture(10, 4, (_column, row) => row < 2), width: 10, height: 4 })
        }
        const feet = createSpriteFeet(reader)

        expect(feet.known('marie.png')).toBeUndefined()
        const [first, second] = await Promise.all([feet.measure('marie.png'), feet.measure('marie.png')])

        expect([first, second, feet.known('marie.png')]).toEqual([0.5, 0.5, 0.5])
        await feet.measure('marie.png')
        expect(read).toEqual(['marie.png'])
    })

    it('are the bottom edge of a picture that cannot be read', async () => {
        const feet = createSpriteFeet(() => Promise.reject(new Error('tainted')))

        expect(await feet.measure('elsewhere.png')).toBe(1)
        expect(feet.known('elsewhere.png')).toBe(1)
    })

    it('are kept apart from another application\'s', async () => {
        const reader: PixelReader = () => Promise.resolve({ pixels: picture(10, 4, () => true), width: 10, height: 4 })

        await createSpriteFeet(reader).measure('marie.png')
        expect(createSpriteFeet(reader).known('marie.png')).toBeUndefined()
    })
})

describe('the box a picture\'s drawing fills', () => {
    it('runs from its highest drawn row to its feet, and from its leftmost drawn column to its rightmost', () => {
        const box = drawnBoxOfPixels(picture(40, 100, (column, row) => row >= 10 && row < 60 && column >= 8 && column < 30), 40, 100)

        expect(box).toEqual({ top: 0.1, left: 0.2, right: 0.75, bottom: 0.6 })
    })

    it('is the whole picture for one with nothing drawn', () => {
        expect(drawnBoxOfPixels(picture(10, 10, () => false), 10, 10)).toEqual(WHOLE_PICTURE)
    })
})
