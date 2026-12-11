import { describe, expect, it } from 'vitest'
import { createAnimatedPictures, type DecodedAnimation, type PictureDecoder } from '../src/components/animatedPictures'
import { createFakeTimers } from './fakeTimers'

const KEPT_UNSHOWN_MS = 60_000

function oneFrame(): DecodedAnimation {
    return { frames: [{ bitmap: { close: () => {} } as ImageBitmap, durationMs: 100 }], repetitions: 0, width: 1, height: 1 }
}

/** A decoder counting what it is asked to decode: `moving.gif` moves, every other picture is still. */
function countingDecoder() {
    const decoded: string[] = []
    const held: string[] = []
    const decoder: PictureDecoder = {
        frames(url) {
            decoded.push(url)
            return Promise.resolve(url === 'moving.gif' ? oneFrame() : null)
        },
        still(url) {
            held.push(url)
            return { decode: () => Promise.resolve() }
        },
    }

    return { decoder, decoded, held }
}

describe('animated pictures', () => {
    it('decodes a picture once while it is shown, and keeps it a while after', async () => {
        const timers = createFakeTimers()
        const { decoder, decoded } = countingDecoder()
        const pictures = createAnimatedPictures(timers.scheduler, decoder)

        await pictures.decodedAnimation('moving.gif')
        await pictures.decodedAnimation('moving.gif')
        expect(decoded).toEqual(['moving.gif'])
        pictures.releaseAnimation('moving.gif')
        pictures.releaseAnimation('moving.gif')
        await timers.pass(KEPT_UNSHOWN_MS - 1)
        expect(pictures.readyPicture('moving.gif')).not.toBeUndefined()
        pictures.releaseAnimation('moving.gif')
        await timers.pass(KEPT_UNSHOWN_MS)
        expect(pictures.readyPicture('moving.gif')).toBeUndefined()
        await pictures.decodedAnimation('moving.gif')
        expect(decoded).toEqual(['moving.gif', 'moving.gif'])
    })

    it('readies a still picture by holding it decoded, and lets it go once unshown', async () => {
        const timers = createFakeTimers()
        const { decoder, held } = countingDecoder()
        const pictures = createAnimatedPictures(timers.scheduler, decoder)

        await pictures.preparePicture('still.png')
        expect(held).toEqual(['still.png'])
        expect(pictures.readyPicture('still.png')).toBeNull()
        pictures.releaseAnimation('still.png')
        await timers.pass(KEPT_UNSHOWN_MS)
        expect(pictures.readyPicture('still.png')).toBeUndefined()
        expect(timers.waitingCount()).toBe(0)
    })

    it('keeps no picture between two applications', async () => {
        const timers = createFakeTimers()
        const { decoder, decoded } = countingDecoder()

        await createAnimatedPictures(timers.scheduler, decoder).decodedAnimation('moving.gif')
        await createAnimatedPictures(timers.scheduler, decoder).decodedAnimation('moving.gif')
        expect(decoded).toEqual(['moving.gif', 'moving.gif'])
    })
})
