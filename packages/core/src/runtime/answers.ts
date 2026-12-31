import { isRightCode } from '../format/codes'
import { scaleOf } from '../format/counterNumbers'
import type { PlayerSnapshot } from './playerSnapshot'
import { withNameGiven, type PlaythroughValues } from './playthroughValues'
import { within } from './questionSteps'

/**
 * What the player gives at a stop that asks for something, kept in the playthrough. Each is null when the stop shown asks
 * for something else.
 */

/** The name typed, cut to the longest allowed. When nothing is typed, the default stays. */
export function withNameTyped(snapshot: PlayerSnapshot, typed: string): PlayerSnapshot | null {
    return snapshot.step.type === 'ask'
        ? { ...snapshot, names: withNameGiven(snapshot.names, snapshot.step.ask.askedNameId, typed) }
        : null
}

/** The number given, in the counter's units, kept within the bounds; the number proposed for null. */
export function withNumberGiven(values: PlaythroughValues, snapshot: PlayerSnapshot, units: number | null): PlayerSnapshot | null {
    const step = snapshot.step

    return step.type === 'askNumber'
        ? values.withCount(snapshot, step.ask.counterId, within(units ?? step.proposed, step.minimum, step.maximum))
        : null
}

/**
 * The code typed: its decision holds `right` when it is one of the answers, `wrong` otherwise, never both. What was
 * typed is kept nowhere.
 */
export function withCodeTyped(values: PlaythroughValues, snapshot: PlayerSnapshot, typed: string): { snapshot: PlayerSnapshot; isRight: boolean } | null {
    if (snapshot.step.type !== 'askCode') {
        return null
    }
    const { ask } = snapshot.step
    const isRight = isRightCode(typed, ask)
    const cleared = values.undecide(snapshot, ask.decisionId, isRight ? ask.wrongValueId : ask.rightValueId)

    return { snapshot: values.decide(cleared, ask.decisionId, isRight ? ask.rightValueId : ask.wrongValueId), isRight }
}

/**
 * A place of the grid picked, from 1: the grid's counter takes its number and the marking counter 0, or, for a place
 * marked, the other way round. Null too for a place the grid does not have, or marked on a grid without marks.
 */
export function withCellPicked(values: PlaythroughValues, snapshot: PlayerSnapshot, number: number, isMark: boolean): PlayerSnapshot | null {
    const grid = snapshot.step.type === 'grid' ? snapshot.step.grid : null

    if (grid === null || number < 1 || number > grid.columns * grid.rows || (isMark && grid.markCounterId === undefined)) {
        return null
    }
    const units = (counterId: string, wanted: boolean) => (wanted ? number : 0) * scaleOf(values.counterOf(counterId))

    return {
        ...snapshot,
        counters: {
            ...snapshot.counters,
            [grid.counterId]: units(grid.counterId, !isMark),
            ...(grid.markCounterId === undefined ? {} : { [grid.markCounterId]: units(grid.markCounterId, isMark) }),
        },
    }
}
