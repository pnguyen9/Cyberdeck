import type { DesktopBridge } from '../../electron/bridge'

declare global {
    interface Window {
        /** Present when the page runs in the desktop editor, exposed by its preload script. */
        cyberdeckDesktop?: DesktopBridge
    }
}

/** The desktop editor's bridge to its main process. Undefined when the page runs in a browser. */
export function findDesktopBridge(): DesktopBridge | undefined {
    return window.cyberdeckDesktop
}
