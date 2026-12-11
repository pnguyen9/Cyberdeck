import { describe, expect, it } from 'vitest'
import { loadedOnce } from '../src/components/loadedOnce'

describe('loadedOnce', () => {
    it('loads each address the first time it is asked for, and gives the same for every later ask', async () => {
        const loads: string[] = []
        const imageAt = loadedOnce(url => {
            loads.push(url)
            return Promise.resolve(`image of ${url}`)
        })

        expect(await imageAt('a.png')).toBe('image of a.png')
        expect(await imageAt('a.png')).toBe('image of a.png')
        expect(await imageAt('b.png')).toBe('image of b.png')
        expect(loads).toEqual(['a.png', 'b.png'])
    })

    it('gives null for an address that cannot be loaded, without trying again', async () => {
        let attempts = 0
        const imageAt = loadedOnce(() => {
            attempts++
            return Promise.reject(new Error('broken picture'))
        })

        expect(await imageAt('broken.png')).toBeNull()
        expect(await imageAt('broken.png')).toBeNull()
        expect(attempts).toBe(1)
    })

    it('keeps what each cache loaded to itself', async () => {
        const loads: string[] = []
        const load = (url: string) => {
            loads.push(url)
            return Promise.resolve(url)
        }

        await loadedOnce(load)('a.png')
        await loadedOnce(load)('a.png')
        expect(loads).toEqual(['a.png', 'a.png'])
    })
})
