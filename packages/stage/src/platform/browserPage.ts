import type { AppPage } from '../app/aboutApp'
import { howItRuns, type HowItRuns } from '../app/howItRuns'
import type { MediaQueries } from '../app/mediaQuery'
import { operatingSystemOf } from '../app/system'
import { createBrowserFullscreen } from './browserFullscreen'

/** The browser's media queries. None where there is no window, or no `matchMedia` to evaluate them. */
export const browserMediaQueries: MediaQueries = query =>
  typeof window === 'undefined' || typeof window.matchMedia !== 'function' ? undefined : window.matchMedia(query)

function howThisPageRuns(hasDesktopBridge: boolean): HowItRuns {
  const isStandalone = browserMediaQueries('(display-mode: standalone)')?.matches === true
    // Safari on iPhones and iPads says so its own way.
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
  return howItRuns({ hasDesktopBridge, protocol: window.location.protocol, isStandalone })
}

/**
 * The page the application runs in, as the browser tells it. `hasDesktopBridge` is true when the
 * desktop shell handed it its bridge.
 */
export function createBrowserAppPage(hasDesktopBridge: boolean): AppPage {
  return {
    howItRuns: howThisPageRuns(hasDesktopBridge),
    storage: () => window.localStorage,
    root: document.documentElement,
    mediaQueries: browserMediaQueries,
    serviceWorkers: 'serviceWorker' in navigator ? navigator.serviceWorker : undefined,
    reload: () => window.location.reload(),
    onShown: callback => document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        callback()
      }
    }),
    onPageHide: callback => window.addEventListener('pagehide', callback),
    system: { operatingSystem: operatingSystemOf(navigator.userAgent), languages: () => navigator.languages },
    fullscreen: createBrowserFullscreen(),
  }
}
