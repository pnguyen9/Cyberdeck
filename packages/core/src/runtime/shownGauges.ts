import type { GaugeColor, GaugePlace } from '../format/storyFormat'
import { withValues, type ValueOf } from '../format/textValues'
import { writtenAmount } from '../format/counterNumbers'
import type { StageState } from './stageState'
import type { PlaythroughHeld, PlaythroughValues } from './playthroughValues'

/** A gauge as the player draws it. */
export interface ShownGauge {
    counterId: string
    label: string
    /** How full the bar is, from 0 to 1. */
    share: number
    numbers: { held: string; maximum: string } | null
    place: GaugePlace
    color: GaugeColor | null
    /** The character on whose party or foe card the bar stands, null for one in a corner or in the party check. */
    characterId: string | null
    /** The bar belongs to the whole party, `on the party`: it stands in the party check only. Since 3.16. */
    onParty: boolean
    /** The letter of the foe's card it stands on, `on Rat A`: null for a card without one. */
    letter: string | null
}

/** What the gauges show besides the stage: the counters' values, their names and the values in their labels. */
export interface GaugeReading {
    values: PlaythroughValues
    held: PlaythroughHeld
    counterNames: ReadonlyMap<string, string>
    valueOf: ValueOf
}

/**
 * The gauges on the stage as they show now: each counter's share of its maximum, from 0 to 1, its
 * label with the values in it, and its numbers when it shows them.
 */
export function gaugesShown(stage: StageState, { values, held, counterNames, valueOf }: GaugeReading): ShownGauge[] {
    return stage.gauges.map(({ counterId, look }) => {
        const counter = values.counterOf(counterId)
        const units = values.countOf(held, counterId)
        const maximum =
            look.maximum.type === 'amount'
                ? look.maximum.amount
                : values.inUnitsOf(values.countOf(held, look.maximum.counterId), look.maximum.counterId, counterId)
        const label = look.label ?? counterNames.get(counterId) ?? ''

        return {
            counterId,
            label: withValues(label, valueOf),
            share: maximum <= 0 ? 0 : Math.min(1, Math.max(0, units / maximum)),
            numbers: look.numbers ? { held: writtenAmount(units, counter), maximum: writtenAmount(Math.round(maximum), counter) } : null,
            place: look.place,
            color: look.color,
            characterId: look.characterId ?? null,
            letter: look.letter ?? null,
            onParty: look.onParty === true,
        }
    })
}
