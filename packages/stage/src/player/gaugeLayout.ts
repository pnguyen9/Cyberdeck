import { GAUGE_PLACES, type GaugeColor, type GaugePlace, type ShownGauge } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'

/** Where the stacks stand, in the stage's pixels: from its top edge and its sides, and above the menu's top edge. */
export const GAUGE_INSET = { top: 36, side: 48, aboveMenu: 17 } as const

/** The size of each stack shown, in the stage's pixels. */
export type GaugeStackSizes = Partial<Record<GaugePlace, { width: number; height: number }>>

const COLORS: Readonly<Record<GaugeColor, string>> = {
    green: '#5fd97a',
    blue: '#6cb8ff',
    red: '#ff6b6b',
    gold: '#f2c94c',
    purple: '#b48cff',
    pink: '#ff8cc6',
}

/** A bar's colour: its own, else green to gold to red as it empties, as health does. */
export function gaugeColor(gauge: Pick<ShownGauge, 'color' | 'share'>): string {
    if (gauge.color !== null) {
        return COLORS[gauge.color]
    }
    return gauge.share > 0.5 ? COLORS.green : gauge.share > 0.2 ? COLORS.gold : COLORS.red
}

/** How full a bar is, in whole percent. */
export function gaugePercent(gauge: Pick<ShownGauge, 'share'>): number {
    return Math.round(gauge.share * 100)
}

/** The messages that word a bar's value for screen readers. */
export type GaugeMessages = Pick<Messages['player'], 'gaugePercent' | 'gaugeNumbers'>

/** A bar as drawn: how full it is, its colour, and its value as a screen reader tells it. */
export interface GaugeRow extends ShownGauge {
    percent: number
    barColor: string
    valueText: string
}

/** The gauges of a corner, the class placing it, and whether another corner on its side shows some too. */
export interface GaugeCorner {
    place: GaugePlace
    cornerClass: string
    gauges: GaugeRow[]
    sharesSide: boolean
}

/** A bar's value for screen readers: its numbers when it shows them, else how full it is. */
function gaugeValueText(gauge: ShownGauge, messages: GaugeMessages): string {
    return gauge.numbers === null
        ? messages.gaugePercent({ percent: gaugePercent(gauge) })
        : messages.gaugeNumbers({ held: gauge.numbers.held, maximum: gauge.numbers.maximum })
}

/** A bar as drawn, in a corner or on a party card. */
export function gaugeRow(gauge: ShownGauge, messages: GaugeMessages): GaugeRow {
    return { ...gauge, percent: gaugePercent(gauge), barColor: gaugeColor(gauge), valueText: gaugeValueText(gauge, messages) }
}

/** The corners that show gauges, in the order of `GAUGE_PLACES`. Gauges on a card or on the whole party stand in none. */
export function gaugeCorners(gauges: readonly ShownGauge[], messages: GaugeMessages): GaugeCorner[] {
    const shown = GAUGE_PLACES
        .map(place => ({ place, gauges: gauges.filter(gauge => gauge.place === place && gauge.characterId === null && !gauge.onParty) }))
        .filter(corner => corner.gauges.length > 0)
    const sideOf = (place: string) => place.split(' ')[1]

    return shown.map(corner => ({
        place: corner.place,
        cornerClass: corner.place.replace(' ', '-'),
        gauges: corner.gauges.map(gauge => gaugeRow(gauge, messages)),
        sharesSide: shown.some(other => other !== corner && sideOf(other.place) === sideOf(corner.place)),
    }))
}
