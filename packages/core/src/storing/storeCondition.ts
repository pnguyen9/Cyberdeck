import { unitsFromSaved as unitsOf } from '../format/counterNumbers'
import { normalizeName } from '../format/names'
import type { StoredCondition } from '../format/storyFormat'
import { valueNamedIn } from '../format/valueTags'
import type { Condition } from '../importer/importTypes'
import { readAmount } from '../importer/readControl'
import type { ImportRegistries } from './importRegistries'
import { amountOf } from './storedAmounts'

/** The registries a condition reads. */
export type ConditionRegistries = Pick<ImportRegistries, 'decisions' | 'counters' | 'endings' | 'memories' | 'reading'>

type IsCondition = Extract<Condition, { type: 'is' }>
type CompareCondition = Extract<Condition, { type: 'compare' }>

/** A condition as stored: the decisions, counters, lists, endings and memories it names by identifier. */
export function storeCondition(condition: Condition, registries: ConditionRegistries): StoredCondition {
    switch (condition.type) {
        case 'is':
            return storeIsCondition(condition, registries)
        case 'compare':
            return storeCompareCondition(condition, registries)
        case 'remembered':
            return { type: 'remembered', memoryId: registries.memories.idOf(condition.memory), negated: condition.negated }
        case 'endingSeen':
            return { type: 'endingSeen', endingId: registries.endings.idOf(condition.ending), negated: condition.negated }
        case 'noFoes':
            return condition
        case 'and':
        case 'or':
            return { type: condition.type, conditions: condition.conditions.map(part => storeCondition(part, registries)) }
        case 'invalid':
            throw new Error(`Invalid condition "${condition.text}": the import reported it as an error`)
    }
}

/** `[if: Bag is Key]`: a list's size or place, a counter's value, or a decision's value. */
function storeIsCondition(condition: IsCondition, { decisions, counters, reading }: ConditionRegistries): StoredCondition {
    const operator = condition.negated ? '!=' : '='
    const placed = reading.splitPlace(condition.decision)

    if (placed !== null && normalizeName(placed.place) === 'size') {
        const listId = reading.lists.find(placed.list).id
        const other = valueNamedIn(condition.value)

        return other === null
            ? { type: 'listSize', listId, operator, amount: readAmount(condition.value) ?? 0 }
            : { type: 'listSize', listId, operator, amount: 0, otherCounterId: counters.find(other).id }
    }

    if (placed !== null) {
        return {
            type: 'listItem',
            listId: reading.lists.find(placed.list).id,
            place: reading.listPlace(placed.place),
            value: reading.listValue(condition.value),
            negated: condition.negated,
        }
    }
    const counter = counters.get(condition.decision)

    if (counter !== undefined) {
        const other = valueNamedIn(condition.value)

        return other === null
            ? { type: 'counter', counterId: counter.id, operator, amount: unitsOf(amountOf(condition.value), counter) }
            : { type: 'counter', counterId: counter.id, operator, amount: 0, otherCounterId: counters.find(other).id }
    }
    const decision = decisions.find(condition.decision)

    return { type: 'is', decisionId: decision.id, valueId: decisions.findValue(decision, condition.value).id, negated: condition.negated }
}

/** `[if: Affection >= 3]`: a list's size or a counter, against a number or another counter. */
function storeCompareCondition(condition: CompareCondition, { counters, reading }: ConditionRegistries): StoredCondition {
    const sized = reading.splitPlace(condition.counter)

    if (sized !== null && normalizeName(sized.place) === 'size') {
        const listId = reading.lists.find(sized.list).id

        return condition.other === undefined
            ? { type: 'listSize', listId, operator: condition.operator, amount: condition.amount }
            : { type: 'listSize', listId, operator: condition.operator, amount: 0, otherCounterId: counters.find(condition.other).id }
    }
    const counter = counters.find(condition.counter)

    return condition.other === undefined
        ? { type: 'counter', counterId: counter.id, operator: condition.operator, amount: unitsOf(condition.amount, counter) }
        : { type: 'counter', counterId: counter.id, operator: condition.operator, amount: 0, otherCounterId: counters.find(condition.other).id }
}
