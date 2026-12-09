import { createInvoke } from '@cyberdeck/desktop/invoke'
import type { DesktopBridge } from '../../electron/bridge'

/** Calls the main process, rethrowing its errors with their message alone. */
export const createDesktopInvoke = (bridge: DesktopBridge) => createInvoke(bridge)
