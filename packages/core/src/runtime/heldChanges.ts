import { withoutEntry } from '../shared/omit'
import type { ClockCounters } from './clockCounters'
import type { PlayerSnapshot } from './playerSnapshot'
import type { ProfileChange } from './profileValues'
import { withNameGiven, type PlaythroughValues } from './playthroughValues'

/** A value changed by hand, by an author testing the story: what a playthrough holds, or what the profile has. */
export type HeldChange =
    | { type: 'decision'; decisionId: string; valueIds: readonly string[] }
    | { type: 'counter'; counterId: string; units: number }
    | { type: 'name'; askedNameId: string; name: string }
    | ProfileChange

/**
 * The snapshot with a value of the playthrough changed by hand: a decision, a counter or a name given. A
 * counter the clock gives keeps following the clock: a value given by hand would not last past the next step.
 */
export function withHeldChange(
    snapshot: PlayerSnapshot,
    change: Exclude<HeldChange, ProfileChange>,
    values: PlaythroughValues,
    clockCounters: ClockCounters,
): PlayerSnapshot {
    switch (change.type) {
        case 'decision': {
            const decisions = change.valueIds.length === 0
                ? withoutEntry(snapshot.decisions, change.decisionId)
                : { ...snapshot.decisions, [change.decisionId]: [...change.valueIds] }

            return { ...snapshot, decisions }
        }
        case 'counter':
            return clockCounters.gives(change.counterId) ? snapshot : values.withCount(snapshot, change.counterId, change.units)
        case 'name':
            return { ...snapshot, names: withNameGiven(snapshot.names, change.askedNameId, change.name) }
    }
}
