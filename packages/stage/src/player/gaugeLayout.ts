import type { GaugePlace } from '@cyberdeck/core'

/** Where the stacks stand, in the stage's pixels: from its top edge and its sides, and above the menu's top edge. */
export const GAUGE_INSET = { top: 36, side: 48, aboveMenu: 17 } as const

/** The size of each stack shown, in the stage's pixels. */
export type GaugeStackSizes = Partial<Record<GaugePlace, { width: number; height: number }>>
