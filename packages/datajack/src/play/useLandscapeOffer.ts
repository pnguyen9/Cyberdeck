import type { FullscreenPort } from '@cyberdeck/stage'
import { computed, onScopeDispose, ref } from 'vue'
import { landscapeAsk } from './landscape'

export interface LandscapeOfferDependencies {
    fullscreen: FullscreenPort
    /** A screen without a mouse, a finger its pointer. */
    isTouchScreen: () => boolean
    isPortrait: () => boolean
    /** Whether the player said *Not now*, for this game. */
    isDismissed: () => boolean
}

/**
 * What a phone or a tablet is asked as a game plays, following the page in and out of full screen,
 * and the way into full screen the offer gives. Follows full screen until the scope is disposed.
 */
export function useLandscapeOffer(dependencies: LandscapeOfferDependencies) {
    const { fullscreen } = dependencies
    const isFullscreen = ref(fullscreen.isActive())
    const canFullscreen = fullscreen.isEnabled

    onScopeDispose(fullscreen.onChange(() => {
        isFullscreen.value = fullscreen.isActive()
    }))

    const ask = computed(() => landscapeAsk({
        isTouchScreen: dependencies.isTouchScreen(),
        isPortrait: dependencies.isPortrait(),
        isFullscreen: isFullscreen.value,
        canFullscreen,
        isDismissed: dependencies.isDismissed(),
    }))

    /**
     * Full screen, then the orientation locked sideways where the browser allows. Elsewhere the player
     * turns the device.
     */
    async function playFullscreen() {
        try {
            await fullscreen.enter()
        } catch {
            return
        }

        try {
            await fullscreen.lockLandscape()
        } catch {
            // Locking is refused: the message asks to turn the device while it is held upright.
        }
    }

    return { ask, isFullscreen, canFullscreen, playFullscreen }
}
