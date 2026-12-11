import { unitsFromSaved as unitsOf } from '../format/counterNumbers'
import type { Counter, StoredAskBound } from '../format/storyFormat'
import type { AskBound } from '../importer/importTypes'
import { readAmount } from '../importer/readControl'
import type { CounterRegistry } from './counterRegistry'

/** A number as written, which `checkReferences` made sure is one. */
export function amountOf(value: string): number {
    const amount = readAmount(value)

    if (amount === null) {
        throw new Error(`"${value}" is no number: check the import with checkReferences before storing it`)
    }
    return amount
}

/** A bound as stored: a number in the units of the counter it bounds, or the counter it reads. */
export function storedBound(written: AskBound, counter: Counter, counters: CounterRegistry): StoredAskBound {
    return written.type === 'amount'
        ? { type: 'amount', amount: unitsOf(written.amount, counter) }
        : { type: 'counter', counterId: counters.find(written.counter).id }
}
