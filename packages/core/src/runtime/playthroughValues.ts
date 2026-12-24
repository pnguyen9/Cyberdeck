import type {
    Counter,
    CounterOperator,
    Decision,
    ListPlace,
    ListValue,
    ProjectDocument,
    SortOrder,
    StoredAskBound,
    StoredCondition,
    StoredListChange,
    StoredTake,
} from '../format/storyFormat'
import { normalizeName } from '../format/names'
import { givenName } from '../format/textValues'
import { withoutEntry } from '../shared/omit'
import { amountOf, savedAmount, unitsFromText, wholeAmount, writtenAmount } from '../format/counterNumbers'
import { required } from '../shared/required'
import { drawFrom } from './chance'
import { cardCounterOf, cardOfValue, counterIdHeld, isCardValueId, type FoeCountersProject } from '../format/foeCounters'
import { cardKey } from '../format/stageFormat'
import type { NameState, PlayerSnapshot } from './playerSnapshot'

/**
 * What a playthrough holds that its nodes read and change: decisions, counters, lists and the draws' seed; and the stage,
 * whose foes `no foes are left` reads and whose party `members of the party` does, when it is known.
 */
export type PlaythroughHeld = Pick<PlayerSnapshot, 'decisions' | 'counters' | 'lists' | 'seed'> & Partial<Pick<PlayerSnapshot, 'stage'>>

/** What the profile knows, for the conditions that ask it. */
export interface ProfileKnowledge {
    isRemembered: (memoryId: string) => boolean
    hasSeenEnding: (endingId: string) => boolean
}

/**
 * The values of a playthrough, read and changed through the story's decisions, counters and lists.
 * Reading takes what the playthrough holds; changing returns what it holds next, a new object, the
 * one given left as it was.
 */
export class PlaythroughValues {
    private readonly decisionsById: ReadonlyMap<string, Decision>
    private readonly initialCounts: ReadonlyMap<string, number>
    /** The decimals of each counter that keeps some, by identifier: for bounds read from another counter. */
    private readonly counterDecimals: ReadonlyMap<string, number>
    /** What each list holds when a game starts. */
    private readonly initialLists: ReadonlyMap<string, readonly string[]>
    private readonly profile: ProfileKnowledge
    /** The foes' stats, for the counters of their cards, `HP of Rat A`. */
    private readonly foeCounters: FoeCountersProject

    constructor(
        project: Pick<ProjectDocument, 'decisions' | 'counters' | 'lists'> & Partial<Pick<ProjectDocument, 'foeStats' | 'characters'>>,
        profile: ProfileKnowledge,
    ) {
        this.foeCounters = {
            characters: project.characters ?? [],
            decisions: project.decisions,
            ...(project.foeStats === undefined ? {} : { foeStats: project.foeStats }),
        }
        this.decisionsById = new Map(project.decisions.map(decision => [decision.id, decision]))
        this.initialCounts = new Map(project.counters.map(counter => [counter.id, counter.initial]))
        this.counterDecimals = new Map(
            project.counters.flatMap(counter => (counter.decimals === undefined ? [] : [[counter.id, counter.decimals] as const])),
        )
        this.initialLists = new Map((project.lists ?? []).map(list => [list.id, list.initial]))
        this.profile = profile
    }

    /** What a counter holds now, in its units: for `HP of {Aim}`, the counter of the card `Aim` holds now. */
    countOf(held: PlaythroughHeld, counterId: string): number {
        const heldId = counterIdHeld(this.foeCounters, held.decisions, counterId)

        return Object.hasOwn(held.counters, heldId)
            ? (held.counters[heldId] ?? 0)
            : (this.initialCounts.get(heldId) ?? cardCounterOf(this.foeCounters, heldId)?.initial ?? 0)
    }

    /** What a counter holds now, as a whole number. */
    wholeCountOf(held: PlaythroughHeld, counterId: string): number {
        return wholeAmount(this.countOf(held, counterId), this.counterOf(counterId))
    }

    /** What a counter holds now, its decimals kept: 2.4 for a candle at 2.40. */
    amountOf(held: PlaythroughHeld, counterId: string): number {
        return amountOf(this.countOf(held, counterId), this.counterOf(counterId))
    }

    /** A number in one counter's units, in another's: hundredths of a dollar as whole dollars, or back. */
    inUnitsOf(units: number, fromCounterId: string, toCounterId: string): number {
        return units * 10 ** ((this.counterOf(toCounterId).decimals ?? 0) - (this.counterOf(fromCounterId).decimals ?? 0))
    }

    /** How a counter keeps its numbers: its decimals, none when it keeps whole numbers. */
    counterOf(counterId: string): Pick<Counter, 'decimals'> {
        return { decimals: this.counterDecimals.get(counterId) ?? cardCounterOf(this.foeCounters, counterId)?.decimals ?? 0 }
    }

    /** The counter holding a number of its units: for `HP of {Aim}`, the counter of the card `Aim` holds now. */
    withCount<Held extends PlaythroughHeld>(held: Held, counterId: string, units: number): Held {
        return { ...held, counters: { ...held.counters, [counterIdHeld(this.foeCounters, held.decisions, counterId)]: units } }
    }

    /**
     * A bound in the units of the counter asked for: a number as stored, or what a counter holds now,
     * rounded towards the inside when it keeps more decimals.
     */
    boundOf(held: PlaythroughHeld, bound: StoredAskBound | null, askedCounterId: string, rounding: 'up' | 'down'): number | null {
        if (bound === null) {
            return null
        }

        if (bound.type === 'amount') {
            return bound.amount
        }

        const scaled = this.inUnitsOf(this.countOf(held, bound.counterId), bound.counterId, askedCounterId)

        return rounding === 'up' ? Math.ceil(scaled) : Math.floor(scaled)
    }

    /** What a list holds now. */
    listOf(held: PlaythroughHeld, listId: string): readonly string[] {
        const lists = held.lists ?? {}

        return Object.hasOwn(lists, listId) ? lists[listId] ?? [] : this.initialLists.get(listId) ?? []
    }

    /** The list holding its new values: an array of its own, which nothing else changes afterwards. */
    setList<Held extends PlaythroughHeld>(held: Held, listId: string, items: readonly string[]): Held {
        return { ...held, lists: { ...held.lists, [listId]: items } }
    }

    /** The number of a place: written, or what a counter holds, whole. */
    placeNumber(held: PlaythroughHeld, place: ListPlace): number {
        return place.type === 'number' ? place.number : this.wholeCountOf(held, place.counterId)
    }

    /** What a place of a list holds. Nothing for a place outside the list. */
    itemAt(held: PlaythroughHeld, listId: string, place: ListPlace): string {
        return this.listOf(held, listId)[this.placeNumber(held, place) - 1] ?? ''
    }

    /** A value as text: written, a decision's value, a counter's number, another place's value. */
    textOf(held: PlaythroughHeld, value: ListValue): string {
        switch (value.type) {
            case 'text':
                return value.text
            case 'decision':
                return this.heldValueName(held, value.decisionId) ?? ''
            case 'counter':
                return writtenAmount(this.countOf(held, value.counterId), this.counterOf(value.counterId))
            case 'item':
                return this.itemAt(held, value.listId, value.place)
        }
    }

    /** The values a decision holds. Own entries only: a decision identifier from a downloaded game may be `constructor` or `__proto__`. */
    heldValues(held: PlaythroughHeld, decisionId: string): readonly string[] {
        return Object.hasOwn(held.decisions, decisionId) ? held.decisions[decisionId] ?? [] : []
    }

    /**
     * Whether a decision holds a value: the value itself, or the card picked on the cards that the value is named like,
     * `Aim is Rat A` while `Aim` holds the card Rat A.
     */
    private holdsValue(held: PlaythroughHeld, decisionId: string, valueId: string): boolean {
        const named = cardOfValue(this.foeCounters, decisionId, valueId)

        return this.heldValues(held, decisionId).some(heldId => heldId === valueId || (named !== undefined && isCardValueId(heldId)
            && cardKey(required(cardOfValue(this.foeCounters, decisionId, heldId))) === cardKey(named)))
    }

    /** The name of the value a decision holds, its first for a decision holding several. */
    heldValueName(held: PlaythroughHeld, decisionId: string): string | undefined {
        const heldId = this.heldValues(held, decisionId)[0]

        return this.valueName(decisionId, heldId)
    }

    /** The name of a decision's value. */
    valueName(decisionId: string, valueId: string | undefined): string | undefined {
        return this.decisionsById.get(decisionId)?.values.find(value => value.id === valueId)?.name
    }

    /** A decision's value named as given, whatever the case or spacing. */
    valueNamed(decisionId: string, name: string) {
        const wanted = normalizeName(name)

        return this.decisionsById.get(decisionId)?.values.find(value => normalizeName(value.name) === wanted)
    }

    /** The values a decision may take: none for a decision the story does not have. */
    valuesOf(decisionId: string): Decision['values'] {
        return this.decisionsById.get(decisionId)?.values ?? []
    }

    /** The decision holding the value: added to those it holds when it holds several, in place of the one it held otherwise. */
    decide<Held extends PlaythroughHeld>(held: Held, decisionId: string, valueId: string): Held {
        const heldValues = this.heldValues(held, decisionId)
        const values = this.decisionsById.get(decisionId)?.multiple
            ? [...heldValues.filter(heldValue => heldValue !== valueId), valueId]
            : [valueId]

        return { ...held, decisions: { ...held.decisions, [decisionId]: values } }
    }

    /** The decision without the value, or without any value when none is given. */
    undecide<Held extends PlaythroughHeld>(held: Held, decisionId: string, valueId: string | null): Held {
        const values = valueId === null ? [] : this.heldValues(held, decisionId).filter(heldValue => heldValue !== valueId)

        return { ...held, decisions: { ...held.decisions, [decisionId]: values } }
    }

    /** Whether a condition holds, on what the playthrough holds and what the profile knows. */
    holds(held: PlaythroughHeld, condition: StoredCondition): boolean {
        switch (condition.type) {
            case 'counter':
                if (condition.otherCounterId !== undefined) {
                    // Two counters compared as numbers, whatever decimals each keeps.
                    const otherCount = this.savedCountOf(held, condition.otherCounterId)

                    return compare(this.savedCountOf(held, condition.counterId), condition.operator, otherCount)
                }

                return compare(this.countOf(held, condition.counterId), condition.operator, condition.amount)
            case 'is':
                return this.holdsValue(held, condition.decisionId, condition.valueId) !== condition.negated
            case 'listItem':
                return (
                    (normalizeName(this.itemAt(held, condition.listId, condition.place)) === normalizeName(this.textOf(held, condition.value)))
                    !== condition.negated
                )
            case 'listSize':
                return compare(this.listOf(held, condition.listId).length, condition.operator, condition.otherCounterId === undefined
                    ? condition.amount
                    : this.savedCountOf(held, condition.otherCounterId))
            case 'remembered':
                return this.profile.isRemembered(condition.memoryId) !== condition.negated
            case 'endingSeen':
                return this.profile.hasSeenEnding(condition.endingId) !== condition.negated
            case 'noFoes':
                return ((held.stage?.foes.length ?? 0) === 0) !== condition.negated
            case 'and':
                return condition.conditions.every(part => this.holds(held, part))
            case 'or':
                return condition.conditions.some(part => this.holds(held, part))
        }
    }

    /** The list as a list node changes it: a place set, a value added, the list shuffled, cleared or sorted. */
    changeList<Held extends PlaythroughHeld>(held: Held, node: StoredListChange): Held {
        const items = [...this.listOf(held, node.listId)]
        let seed = held.seed

        switch (node.change.type) {
            case 'set': {
                // A place past the end makes the list longer, the places between holding nothing.
                const index = this.placeNumber(held, node.change.place) - 1

                if (index < 0 || index >= 10_000) {
                    return held
                }

                while (items.length <= index) {
                    items.push('')
                }
                items[index] = this.textOf(held, node.change.value)
                break
            }
            case 'add':
                items.push(this.textOf(held, node.change.value))
                break
            case 'shuffle':
                seed = shuffleInPlace(items, seed)
                break
            case 'clear':
                items.length = 0
                break
            case 'places':
                items.splice(0, items.length, ...sortedPlaces(this.listOf(held, node.change.fromListId), node.change.order))
                break
            case 'members':
                items.splice(0, items.length, ...this.partyNames(held))
                break
        }
        return this.setList({ ...held, seed }, node.listId, items)
    }

    /** The names of the party's members, as the story names them, in the order the player set. */
    private partyNames(held: PlaythroughHeld): string[] {
        return (held.stage?.party ?? []).flatMap(member =>
            this.foeCounters.characters.find(character => character.id === member.characterId)?.name ?? [])
    }

    /** A value taken out of a list given to a counter (as a number) or a decision (as the value of that name). */
    giveTaken<Held extends PlaythroughHeld>(held: Held, into: StoredTake['into'], taken: string): Held {
        if (into.type === 'counter') {
            const units = unitsFromText(taken, this.counterOf(into.counterId))

            return units === null ? held : this.withCount(held, into.counterId, units)
        }

        const value = this.valueNamed(into.decisionId, taken)

        return value === undefined ? held : this.decide(held, into.decisionId, value.id)
    }

    /** What a counter holds as the number it stands for, whatever decimals it keeps. */
    private savedCountOf(held: PlaythroughHeld, counterId: string): number {
        return savedAmount(this.countOf(held, counterId), this.counterOf(counterId))
    }
}

/** The names with the one typed for an asked name, cut to the longest allowed. Typing nothing leaves its default. */
export function withNameGiven(names: NameState, askedNameId: string, typed: string): NameState {
    const name = givenName(typed)

    return name === '' ? withoutEntry(names, askedNameId) : { ...names, [askedNameId]: name }
}

/**
 * The places of a list, from 1, ordered by the numbers its items hold: the highest or the lowest first,
 * places holding the same number in their order, and places holding no number last.
 */
function sortedPlaces(items: readonly string[], order: SortOrder): string[] {
    const sign = order === 'highest' ? -1 : 1
    const numbered = items.map((item, index) => ({ place: index + 1, number: numberIn(item) }))

    return numbered
        .sort((first, second) => first.number === null || second.number === null
            ? Number(first.number === null) - Number(second.number === null)
            : sign * (first.number - second.number))
        .map(({ place }) => String(place))
}

/** The number an item of a list holds, `7` or `-2.5`, else null. */
function numberIn(item: string): number | null {
    const trimmed = item.trim()
    const number = Number(trimmed)

    return trimmed === '' || !Number.isFinite(number) ? null : number
}

/**
 * Shuffles the items in place, Fisher–Yates from the seed, so that a save resumed shuffles as the
 * game would have. Returns the seed after the draws.
 */
function shuffleInPlace(items: string[], seed: number): number {
    let nextSeed = seed

    for (let index = items.length - 1; index > 0; index--) {
        const draw = drawFrom(nextSeed)

        nextSeed = draw.seed
        const other = Math.floor(draw.fraction * (index + 1))

    ;[items[index], items[other]] = [required(items[other]), required(items[index])]
    }
    return nextSeed
}

function compare(count: number, operator: CounterOperator, amount: number): boolean {
    switch (operator) {
        case '=':
            return count === amount
        case '!=':
            return count !== amount
        case '<':
            return count < amount
        case '<=':
            return count <= amount
        case '>':
            return count > amount
        case '>=':
            return count >= amount
    }
}
