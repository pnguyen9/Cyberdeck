import type { FullscreenPort } from '../app/fullscreen'

/** `ScreenOrientation.lock`, missing from the DOM's types: Chrome on Android has it, in full screen. */
type LockableOrientation = ScreenOrientation & { lock?: (orientation: 'landscape') => Promise<void> }

/** The browser's Fullscreen API, on the page's root element. */
export function createBrowserFullscreen(): FullscreenPort {
    return {
        isEnabled: document.fullscreenEnabled,
        isActive: () => document.fullscreenElement !== null,
        enter: () => document.documentElement.requestFullscreen(),
        exit: () => document.exitFullscreen(),
        onChange(callback) {
            document.addEventListener('fullscreenchange', callback)
            return () => document.removeEventListener('fullscreenchange', callback)
        },
        async lockLandscape() {
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- screen.orientation is missing in older Safari
            await (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape')
        },
    }
}
