import type { FullscreenPort } from '@cyberdeck/stage'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useLandscapeOffer } from '../../src/play/useLandscapeOffer'

afterEach(stopScopes)

/** What the fake full screen is asked, and how it answers. */
interface FullscreenScript {
    refusesEntering?: boolean
    refusesLocking?: boolean
    isEnabled?: boolean
}

/** A full screen the test drives, recording what it is asked. */
function fakeFullscreen(script: FullscreenScript = {}) {
    const calls: string[] = []
    const listeners = new Set<() => void>()
    let isActive = false
    const fullscreen: FullscreenPort = {
        isEnabled: script.isEnabled ?? true,
        isActive: () => isActive,
        enter: () => {
            calls.push('enter')
            return script.refusesEntering === true ? Promise.reject(new Error('refused')) : Promise.resolve()
        },
        exit: () => Promise.resolve(),
        onChange: callback => {
            listeners.add(callback)
            return () => listeners.delete(callback)
        },
        lockLandscape: () => {
            calls.push('lock')
            return script.refusesLocking === true ? Promise.reject(new Error('refused')) : Promise.resolve()
        },
    }

    function change(active: boolean) {
        isActive = active
        listeners.forEach(listener => {
            listener()
        })
    }

    return { fullscreen, calls, change, listenerCount: () => listeners.size }
}

/** The offer on a touch screen held sideways unless told otherwise. */
function offerOver(script: FullscreenScript = {}) {
    const fake = fakeFullscreen(script)
    const isTouchScreen = ref(true)
    const isPortrait = ref(false)
    const isDismissed = ref(false)
    const offer = inScope(() => useLandscapeOffer({
        fullscreen: fake.fullscreen,
        isTouchScreen: () => isTouchScreen.value,
        isPortrait: () => isPortrait.value,
        isDismissed: () => isDismissed.value,
        wording: () => ({ turn: 'Turn it', fullscreenOffer: 'Full screen?' }),
    }))

    return { offer, ...fake, isTouchScreen, isPortrait, isDismissed }
}

describe('the landscape offer', () => {
    it('asks to turn the device upright, offers full screen sideways, and asks nothing of a computer or once dismissed', () => {
        const { offer, isTouchScreen, isPortrait, isDismissed } = offerOver()

        expect(offer.ask.value).toBe('offerFullscreen')
        isPortrait.value = true
        expect(offer.ask.value).toBe('turn')
        isDismissed.value = true
        expect(offer.ask.value).toBe('none')
        isDismissed.value = false
        isTouchScreen.value = false
        expect(offer.ask.value).toBe('none')
    })

    it('words the request to turn the device upright, as a dialog, and the full screen offer sideways', () => {
        const { offer, isPortrait } = offerOver()

        expect([offer.isTurnRequest.value, offer.offerText.value]).toEqual([false, 'Full screen?'])
        isPortrait.value = true
        expect([offer.isTurnRequest.value, offer.offerText.value]).toEqual([true, 'Turn it'])
    })

    it('follows the page in and out of full screen until its scope ends', () => {
        const { offer, change, listenerCount } = offerOver()

        change(true)
        expect([offer.isFullscreen.value, offer.ask.value]).toEqual([true, 'none'])
        change(false)
        expect([offer.isFullscreen.value, offer.ask.value]).toEqual([false, 'offerFullscreen'])
        stopScopes()
        expect(listenerCount()).toBe(0)
    })

    it('offers no full screen where the browser has none', () => {
        const { offer } = offerOver({ isEnabled: false })

        expect([offer.canFullscreen, offer.ask.value]).toEqual([false, 'none'])
    })

    it('enters full screen, then locks the device sideways, a refused lock left unsaid', async () => {
        const { offer, calls } = offerOver({ refusesLocking: true })

        await offer.playFullscreen()
        expect(calls).toEqual(['enter', 'lock'])
    })

    it('locks nothing when full screen is refused', async () => {
        const { offer, calls } = offerOver({ refusesEntering: true })

        await offer.playFullscreen()
        expect(calls).toEqual(['enter'])
    })
})
