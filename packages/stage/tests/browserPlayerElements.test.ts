import { describe, expect, it } from 'vitest'
import { browserPlayerElements } from '../src/platform/browserPlayerElements'

describe('the browser\'s player elements', () => {
    it('plays an animation over the element, done once it finishes or is called off', async () => {
        const played: unknown[] = []
        const animation = { keyframes: [{ opacity: 1 }, { opacity: 0 }], options: { duration: 100 } }
        const animated = (finished: Promise<Animation>) => ({
            animate: (keyframes: Keyframe[] | null, options?: number | KeyframeAnimationOptions) => {
                played.push({ keyframes, options })
                return { finished } as Animation
            },
        })

        await browserPlayerElements.animate(animated(Promise.resolve({} as Animation)), animation)
        await browserPlayerElements.animate(animated(Promise.reject(new Error('Called off'))), animation)
        expect(played).toEqual([animation, animation])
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

    it('plays a track, going on with the one already set, and pauses on none', () => {
        const tracksSet: string[] = []
        let playing = false
        let plays = 0
        const music = {
            get src() {
                return tracksSet.at(-1) ?? ''
            },
            set src(url: string) {
                tracksSet.push(url)
            },
            play: () => {
                plays += 1
                playing = true
                return plays === 1 ? Promise.reject(new Error('Sound before a click')) : Promise.resolve()
            },
            pause: () => {
                playing = false
            },
        }

        browserPlayerElements.playMusic(music, 'blob:theme')
        browserPlayerElements.playMusic(music, 'blob:theme')
        expect({ tracksSet, plays, playing }).toEqual({ tracksSet: ['blob:theme'], plays: 2, playing: true })

        browserPlayerElements.playMusic(music, null)
        expect(playing).toBe(false)
    })
})
