import type { AppPage } from '../app/aboutApp'
import { howItRuns, type HowItRuns } from '../shared/howItRuns'
import type { MediaQueries } from '../app/mediaQuery'
import { operatingSystemOf } from '../app/system'
import { isPlainKeyPress } from '../input/bindings'
import type { KeyPress } from '../input/usePlayerInput'
import type { PlayerPagePort, PressedInput } from '../input/playerPage'
import { createAppLookStore } from './appLookStore'
import { createBrowserFullscreen } from './browserFullscreen'
import { createBrowserShowLook } from './browserLook'
import { browserFocusedElement, browserObserveSize, browserPageKeys } from './browserScreen'

/** The browser's media queries. None where there is no window, or no `matchMedia` to evaluate them. */
const browserMediaQueries: MediaQueries = query =>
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
        lookStore: key => createAppLookStore(() => window.localStorage, key),
        showLanguage: locale => {
            document.documentElement.lang = locale
        },
        showLook: createBrowserShowLook(document.documentElement),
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
        keys: browserPageKeys,
        focusedElement: browserFocusedElement,
        observeSize: browserObserveSize,
    }
}

/** What has the focus as a key is pressed: a text field keeps its letters, a button its Space and Enter. */
function focusOf(target: EventTarget | null): KeyPress['focus'] {
    return target instanceof HTMLInputElement && target.type === 'text' ? 'textField'
        : target instanceof HTMLButtonElement ? 'button' : 'other'
}

/**
 * The page a game is played on: keys and mouse buttons from the whole window, and the page hidden or
 * closed. The side buttons of a mouse would navigate the browser history: the player takes them on
 * press and release, which cancels their default.
 */
export const browserPlayerPage: PlayerPagePort = {
    listenToInputs: inputs => {
        const onKeydown = (event: KeyboardEvent) => {
            const isTaken = inputs.pressKey({
                code: event.code,
                timeStamp: event.timeStamp,
                isRepeat: event.repeat,
                isPlain: isPlainKeyPress(event),
                focus: focusOf(event.target),
            })

            if (isTaken) {
                event.preventDefault()
            }
        }
        const onKeyup = (event: KeyboardEvent) => inputs.releaseKey?.(event.code)
        // A key held as the window loses the keyboard is never told let go.
        const onBlur = () => inputs.releaseKey?.(null)
        const onMouseDown = (event: MouseEvent) => {
            if (inputs.pressButton(event.button)) {
                event.preventDefault()
            }
        }
        const onMouseUp = (event: MouseEvent) => {
            if (inputs.releaseButton(event.button)) {
                event.preventDefault()
            }
        }

        window.addEventListener('keydown', onKeydown)
        window.addEventListener('keyup', onKeyup)
        window.addEventListener('blur', onBlur)
        window.addEventListener('mousedown', onMouseDown)
        window.addEventListener('mouseup', onMouseUp)
        return () => {
            window.removeEventListener('keydown', onKeydown)
            window.removeEventListener('keyup', onKeyup)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('mousedown', onMouseDown)
            window.removeEventListener('mouseup', onMouseUp)
        }
    },
    onHidden: callback => {
        const onPageHide = () => callback()
        const onVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                callback()
            }
        }

        window.addEventListener('pagehide', onPageHide)
        document.addEventListener('visibilitychange', onVisibilityChange)
        return () => {
            window.removeEventListener('pagehide', onPageHide)
            document.removeEventListener('visibilitychange', onVisibilityChange)
        }
    },
    takeNextInput: take => {
        const stop = () => {
            window.removeEventListener('keydown', onKeydown, { capture: true })
            window.removeEventListener('mousedown', onMouseDown, { capture: true })
        }
        const taken = (event: Event, input: PressedInput) => {
            event.preventDefault()
            event.stopPropagation()
            stop()
            take(input)
        }
        const onKeydown = (event: KeyboardEvent) => taken(event, { type: 'key', code: event.code })
        const onMouseDown = (event: MouseEvent) => taken(event, { type: 'mouseButton', button: event.button })

        window.addEventListener('keydown', onKeydown, { capture: true })
        window.addEventListener('mousedown', onMouseDown, { capture: true })
        return stop
    },
    isOnControl: target => target instanceof Element
        && target.closest('button:not([data-stage-gestures]), input, select, textarea, a, label, [role="grid"]') !== null,
}
