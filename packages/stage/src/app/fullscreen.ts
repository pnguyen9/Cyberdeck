import { provide, type InjectionKey } from 'vue'
import { injectProvided, INSIDE_APP } from '../shared/provided'

/** The page's full screen: whether it fills the screen, and switching it. */
export interface FullscreenPort {
    /** Whether the browser lets the page fill the screen at all. */
    isEnabled: boolean
    isActive: () => boolean
    /** Rejects when the browser refuses. */
    enter: () => Promise<void>
    exit: () => Promise<void>
    /** Calls back each time the page enters or leaves full screen. Returns what stops it. */
    onChange: (callback: () => void) => () => void
    /**
     * Locks the device sideways, where the browser allows it in full screen. Elsewhere it rejects or
     * does nothing.
     */
    lockLandscape: () => Promise<void>
}

const FULLSCREEN: InjectionKey<FullscreenPort> = Symbol('fullscreen')

/** Given once at the application's root, by `provideApp`. */
export function provideFullscreen(fullscreen: FullscreenPort) {
    provide(FULLSCREEN, fullscreen)
}

/** The full screen the application's root provides, failing loudly when used outside it. */
export function useFullscreenPort(): FullscreenPort {
    return injectProvided(FULLSCREEN, 'full screen', INSIDE_APP)
}
