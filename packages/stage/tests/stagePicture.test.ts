import { afterEach, describe, expect, it } from 'vitest'
import { ref, shallowRef } from 'vue'
import type { MediaQueries } from '../src/app/mediaQuery'
import { browserPictureCanvas } from '../src/platform/browserPictures'
import type { AnimatedPictures, DecodedAnimation } from '../src/player/animatedPictures'
import { useStagePicture } from '../src/player/useStagePicture'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'

afterEach(stopScopes)

/** Lets the presenter's waits for loading and rendering run out. */
const settle = () => new Promise(resolve => setTimeout(resolve))

function animationOf(durationsMs: readonly number[], repetitions: number): DecodedAnimation {
    const frames = durationsMs.map(durationMs => ({ bitmap: {} as ImageBitmap, durationMs }))

    return { frames, repetitions, width: 4, height: 3 }
}

/** Pictures ready at once when listed in `ready`, the others loading until the test settles them. */
function picturesOf(ready: Record<string, DecodedAnimation | null> = {}) {
    const released: string[] = []
    const loading = new Map<string, (animation: DecodedAnimation | null) => void>()
    const pictures: AnimatedPictures = {
        decodedAnimation: () => Promise.resolve(null),
        releaseAnimation: url => released.push(url),
        readyPicture: url => ready[url],
        preparePicture: () => Promise.resolve(),
        readiedPicture: url => new Promise(resolve => loading.set(url, resolve)),
    }

    return { pictures, released, loading }
}

function systemQueries(asksLessMotion: boolean): MediaQueries {
    return () => ({ matches: asksLessMotion, addEventListener: () => undefined, removeEventListener: () => undefined })
}

function pictureOver(firstUrl: string, pictures: AnimatedPictures, options: { chosenLessMotion?: boolean; systemAsks?: boolean } = {}) {
    const timers = createFakeTimers()
    const url = ref(firstUrl)
    const drawn: number[] = []
    const picture = inScope(() => useStagePicture({
        url: () => url.value,
        chosenLessMotion: options.chosenLessMotion === undefined ? null : shallowRef(options.chosenLessMotion),
        mediaQueries: systemQueries(options.systemAsks ?? false),
        pictures,
        scheduler: timers.scheduler,
        draw: (_animation, frameIndex) => drawn.push(frameIndex),
    }))

    return { picture, url, drawn, timers }
}

describe('a still picture', () => {
    it('is shown without frames once ready', async () => {
        const { picture, drawn } = pictureOver('still.png', picturesOf({ 'still.png': null }).pictures)

        await settle()
        expect(picture.shown.value).toEqual({ url: 'still.png', animation: null })
        expect(drawn).toEqual([])
    })

    it('stays hidden while it loads, the one before staying shown', async () => {
        const { pictures, loading } = picturesOf({ 'first.png': null })
        const { picture, url } = pictureOver('first.png', pictures)

        url.value = 'second.png'
        await settle()
        expect(picture.shown.value?.url).toBe('first.png')

        loading.get('second.png')?.(null)
        await settle()
        expect(picture.shown.value?.url).toBe('second.png')
    })
})

describe('an animated picture', () => {
    it('plays from its first frame as many times as the file says, then holds its last', async () => {
        const animation = animationOf([100, 50], 1)
        const { drawn, timers } = pictureOver('moving.gif', picturesOf({ 'moving.gif': animation }).pictures)

        await settle()
        await timers.pass(1000)
        expect(drawn).toEqual([0, 1, 0, 1])
        expect(timers.waitingCount()).toBe(0)
    })

    it('shows where it ends at once with less motion, or where it starts when it loops for ever', async () => {
        const once = pictureOver('once.gif', picturesOf({ 'once.gif': animationOf([100, 100, 100], 0) }).pictures, { chosenLessMotion: true })
        const looping = pictureOver('loop.gif', picturesOf({ 'loop.gif': animationOf([100, 100], Infinity) }).pictures, { systemAsks: true })

        await settle()
        expect([once.drawn, looping.drawn]).toEqual([[2], [0]])
        expect(once.timers.waitingCount() + looping.timers.waitingCount()).toBe(0)
    })

    it('follows the player\'s choice of motion over the system\'s', async () => {
        const options = { chosenLessMotion: false, systemAsks: true }
        const { drawn } = pictureOver('moving.gif', picturesOf({ 'moving.gif': animationOf([100, 100], 0) }).pictures, options)

        await settle()
        expect(drawn).toEqual([0])
    })

    it('stops playing and lets go of the picture before once another is shown', async () => {
        const { pictures, released } = picturesOf({ 'first.gif': animationOf([100, 100], Infinity), 'second.png': null })
        const { url, drawn, timers } = pictureOver('first.gif', pictures)

        await settle()
        url.value = 'second.png'
        await settle()
        await timers.pass(1000)
        expect(drawn).toEqual([0])
        expect(released).toEqual(['first.gif'])
    })
})

describe('a picture asked for', () => {
    it('is let go of when it is ready after another was asked', async () => {
        const { pictures, released, loading } = picturesOf({ 'third.png': null })
        const { picture, url } = pictureOver('first.png', pictures)

        url.value = 'third.png'
        await settle()
        loading.get('first.png')?.(null)
        await settle()
        expect(picture.shown.value?.url).toBe('third.png')
        expect(released).toEqual(['first.png'])
    })

    it('is let go of, its frames stopped, as the picture goes', async () => {
        const { pictures, released } = picturesOf({ 'moving.gif': animationOf([100, 100], Infinity) })
        const { timers } = pictureOver('moving.gif', pictures)

        await settle()
        stopScopes()
        expect(released).toEqual(['moving.gif'])
        expect(timers.waitingCount()).toBe(0)
    })
})

describe('the browser\'s picture canvas', () => {
    it('draws a frame over the canvas, clearing it first, and nothing without a canvas', () => {
        const calls: unknown[] = []
        const animation = animationOf([100, 100], 0)
        const context = {
            clearRect: (...area: number[]) => calls.push(['clear', ...area]),
            drawImage: (bitmap: ImageBitmap) => calls.push(['draw', bitmap === animation.frames[1]?.bitmap]),
        }
        const canvas = { getContext: () => context } as unknown as HTMLCanvasElement

        browserPictureCanvas.drawFrame(canvas, animation, 1)
        browserPictureCanvas.drawFrame(null, animation, 0)
        expect(calls).toEqual([['clear', 0, 0, 4, 3], ['draw', true]])
    })
})
