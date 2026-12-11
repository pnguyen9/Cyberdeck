import { describe, expect, it } from 'vitest'
import { browserPlayerElements } from '../src/platform/browserPlayerElements'

describe('the browser\'s player elements', () => {
    it('plays an animation over the element', () => {
        const played: unknown[] = []
        const animation = { keyframes: [{ opacity: 1 }, { opacity: 0 }], options: { duration: 100 } }

        browserPlayerElements.animate({ animate: (keyframes, options) => {
            played.push({ keyframes, options })
            return {} as Animation
        } }, animation)
        expect(played).toEqual([animation])
    })

    it('plays a video at the volume asked, muted when the browser refuses sound', async () => {
        const video = { volume: 1, muted: false, plays: 0, play: () => Promise.resolve() }
        let refusals = 1

        video.play = () => {
            video.plays += 1
            refusals -= 1
            return refusals >= 0 ? Promise.reject(new Error('Sound before a click')) : Promise.resolve()
        }
        await browserPlayerElements.playVideo(video, 0.4)
        expect(video).toMatchObject({ volume: 0.4, muted: true, plays: 2 })
    })

    it('rejects a video that cannot play at all', async () => {
        const video = { volume: 1, muted: false, play: () => Promise.reject(new Error('Broken')) }

        await expect(browserPlayerElements.playVideo(video, 1)).rejects.toThrow('Broken')
    })
})
