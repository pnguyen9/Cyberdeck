import { describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { providePlayerSurroundings, usePlayerSurroundings, type PlayerSurroundings } from '../src/player/playerSurroundings'
import { createFakeTimers } from './fakeTimers'

/**
 * Surroundings with nothing of the browser: the fake timers, a fixed date, silent audio, no files, no
 * styles, one seed, a page and elements never touched.
 */
function fakeSurroundings(): PlayerSurroundings {
    const { scheduler, clock } = createFakeTimers()

    return {
        scheduler,
        clock,
        now: () => new Date('2026-12-09T10:00:00Z'),
        audio: { play: () => ({ pause: () => {} }), canSpeak: () => false, speak: () => {}, stopSpeaking: () => {} },
        saveFiles: { urlOf: () => 'file:1', free: () => {} },
        authorStyles: () => ({ setCss: () => {}, loadFonts: () => Promise.resolve(), remove: () => {} }),
        newSeed: () => 0,
        page: { listenToInputs: () => () => {}, onHidden: () => () => {}, takeNextInput: () => () => {}, isOnControl: () => false },
        elements: { animate: () => Promise.resolve(), playVideo: () => Promise.resolve(), playMusic: () => {} },
    }
}

/** The surroundings the screen under test received, for each render. */
const received: PlayerSurroundings[] = []

/** A screen below the application's root, which keeps what it is given. */
const Screen = defineComponent({
    setup() {
        received.push(usePlayerSurroundings())
        return () => null
    },
})

describe('the player\'s surroundings', () => {
    it('are the ones the application\'s root provides, for every screen below', async () => {
        const surroundings = fakeSurroundings()
        const root = {
            setup() {
                providePlayerSurroundings(surroundings)
                return () => h(Screen)
            },
        }

        await renderToString(createSSRApp(root))
        expect(received.at(-1)).toBe(surroundings)
    })

    it('fail loudly when a game is played outside the application', async () => {
        await expect(renderToString(createSSRApp(Screen))).rejects.toThrow('No player surroundings provided')
    })
})
