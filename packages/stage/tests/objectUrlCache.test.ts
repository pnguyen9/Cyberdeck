import { describe, expect, it } from 'vitest'
import { createObjectUrlCache } from '../src/platform/objectUrlCache'

/** Object URLs numbered as they are made, recording those revoked. */
function fakeObjectUrls() {
    let made = 0
    const revoked: string[] = []

    return {
        objectUrls: {
            createObjectURL: () => `blob:${String(++made)}`,
            revokeObjectURL: (url: string) => {
                revoked.push(url)
            },
        },
        revoked,
    }
}

const someBlob = () => Promise.resolve(new Blob(['picture']))

describe('the object URL cache', () => {
    it('makes one URL per key on the first ask, and gives it again without reading the file', async () => {
        const { objectUrls } = fakeObjectUrls()
        const cache = createObjectUrlCache(objectUrls)
        let reads = 0
        const read = () => {
            reads++
            return someBlob()
        }

        expect([await cache.urlOf('a', read), await cache.urlOf('a', read), await cache.urlOf('b', read)]).toEqual(['blob:1', 'blob:1', 'blob:2'])
        expect(reads).toBe(2)
    })

    it('gives a file that is not stored an empty URL, kept the same way', async () => {
        const { objectUrls } = fakeObjectUrls()
        const cache = createObjectUrlCache(objectUrls)

        expect(await cache.urlOf('missing', () => Promise.resolve(null))).toBe('')
        expect(await cache.urlOf('missing', someBlob)).toBe('')
    })

    it('keeps nothing when the read throws, so that the next ask reads again', async () => {
        const { objectUrls } = fakeObjectUrls()
        const cache = createObjectUrlCache(objectUrls)

        await expect(cache.urlOf('a', () => Promise.reject(new Error('missing')))).rejects.toThrow('missing')
        expect(await cache.urlOf('a', someBlob)).toBe('blob:1')
    })

    it('revokes a forgotten URL, and those of every key starting with a prefix, then makes them again', async () => {
        const { objectUrls, revoked } = fakeObjectUrls()
        const cache = createObjectUrlCache(objectUrls)

        for (const key of ['one/a', 'one/b', 'two/a', 'three']) {
            await cache.urlOf(key, someBlob)
        }
        cache.forget('three')
        cache.forget('never asked')
        cache.forgetStartingWith('one/')

        expect(revoked).toEqual(['blob:4', 'blob:1', 'blob:2'])
        expect([await cache.urlOf('two/a', someBlob), await cache.urlOf('one/a', someBlob)]).toEqual(['blob:3', 'blob:5'])
    })
})
