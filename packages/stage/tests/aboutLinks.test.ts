import { describe, expect, it } from 'vitest'
import { isReadonly } from 'vue'
import { aboutLinksOf, createNewVersionPutOff } from '../src/app/aboutApp'

describe('the links of the About panel', () => {
    const ways = ['desktop', 'files', 'web', 'installed'] as const

    it('link to the downloads from a build that does not update itself: the desktop one and the files', () => {
        expect(ways.map(how => aboutLinksOf('downloads', how))).toEqual(['downloads', 'downloads', 'none', 'none'])
    })

    it('link to the project however the page runs, or to nothing when none are asked for', () => {
        expect(ways.map(how => aboutLinksOf('project', how))).toEqual(['project', 'project', 'project', 'project'])
        expect(ways.map(how => aboutLinksOf('none', how))).toEqual(['none', 'none', 'none', 'none'])
    })
})

describe('the new version put off', () => {
    it('is offered again, and asked of the host, when rechecked', () => {
        let checks = 0
        const offer = createNewVersionPutOff(() => {
            checks++
        })

        expect(offer.isNewVersionPutOff.value).toBe(false)
        offer.putOffNewVersion()
        expect(offer.isNewVersionPutOff.value).toBe(true)
        expect(checks).toBe(0)
        offer.recheckNewVersion()
        expect(offer.isNewVersionPutOff.value).toBe(false)
        expect(checks).toBe(1)
        expect(isReadonly(offer.isNewVersionPutOff)).toBe(true)
    })
})
