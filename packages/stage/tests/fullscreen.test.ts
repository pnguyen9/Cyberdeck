import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, type Component } from 'vue'
import { provideFullscreen, type FullscreenPort } from '../src/app/fullscreen'
import { useFullscreen } from '../src/player/stageWindow'
import { mountWithoutPage, unmountAll } from './mountWithoutPage'

/**
 * A full screen held in memory: `enter` and `exit` record what was asked and switch it, unless the
 * browser `refuses`; `switchTo` changes it as the browser would, telling the listeners.
 */
function fakeFullscreen(isActive: boolean, refuses = false) {
    const state = { isActive, asked: [] as string[], listeners: new Set<() => void>() }
    const switchTo = (active: boolean) => {
        state.isActive = active
        state.listeners.forEach(listener => listener())
    }
    const ask = (request: string, active: boolean) => {
        state.asked.push(request)

        if (refuses) {
            return Promise.reject(new Error('Full screen refused'))
        }
        switchTo(active)
        return Promise.resolve()
    }
    const port: FullscreenPort = {
        isEnabled: true,
        isActive: () => state.isActive,
        enter: () => ask('enter', true),
        exit: () => ask('exit', false),
        onChange: (callback) => {
            state.listeners.add(callback)
            return () => state.listeners.delete(callback)
        },
        lockLandscape: () => Promise.resolve(),
    }

    return { state, port, switchTo }
}

/** `useFullscreen` in a mounted screen, in an application giving it `port`. */
function mountFullscreen(port: FullscreenPort, onRefused?: () => void) {
    let fullscreen: ReturnType<typeof useFullscreen> | undefined
    const Screen: Component = {
        setup() {
            fullscreen = useFullscreen(onRefused)
            return () => null
        },
    }

    mountWithoutPage(defineComponent({
        setup() {
            provideFullscreen(port)
            return () => h(Screen)
        },
    }))

    if (fullscreen === undefined) {
        throw new Error('The screen was not set up')
    }
    return fullscreen
}

/** Lets the rejected switches reach their handlers. */
const settled = () => new Promise(resolve => setTimeout(resolve))

describe('the full screen of the window', () => {
    afterEach(unmountAll)

    it('enters when the page is not in full screen, and leaves when it is', () => {
        const { state, port } = fakeFullscreen(false)
        const { isFullscreen, toggleFullscreen } = mountFullscreen(port)

        expect(isFullscreen.value).toBe(false)
        toggleFullscreen()
        expect(isFullscreen.value).toBe(true)
        toggleFullscreen()
        expect(state.asked).toEqual(['enter', 'exit'])
        expect(isFullscreen.value).toBe(false)
    })

    it('starts from the full screen the page is in', () => {
        const { state, port } = fakeFullscreen(true)
        const { isFullscreen, toggleFullscreen } = mountFullscreen(port)

        expect(isFullscreen.value).toBe(true)
        toggleFullscreen()
        expect(state.asked).toEqual(['exit'])
    })

    it('says when the browser refuses, and stays as it was', async () => {
        const { port } = fakeFullscreen(false, true)
        let refusals = 0
        const { isFullscreen, toggleFullscreen } = mountFullscreen(port, () => {
            refusals++
        })

        toggleFullscreen()
        await settled()
        expect(refusals).toBe(1)
        expect(isFullscreen.value).toBe(false)
    })

    it('follows the browser\'s changes while the screen is mounted, and stops once unmounted', () => {
        const { state, port, switchTo } = fakeFullscreen(false)
        const { isFullscreen } = mountFullscreen(port)

        expect(state.listeners.size).toBe(1)
        switchTo(true)
        expect(isFullscreen.value).toBe(true)
        unmountAll()
        expect(state.listeners.size).toBe(0)
        switchTo(false)
        expect(isFullscreen.value).toBe(true)
    })
})
