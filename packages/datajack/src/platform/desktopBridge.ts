import type { DesktopBridge } from '../../electron/bridge'

declare global {
    interface Window {
        /** Present when the page runs in the desktop player, exposed by its preload script. */
        datajackDesktop?: DesktopBridge
    }
}

/** The desktop player's bridge to its main process. Undefined when the page runs in a browser. */
export function findDesktopBridge(): DesktopBridge | undefined {
    return window.datajackDesktop
}
