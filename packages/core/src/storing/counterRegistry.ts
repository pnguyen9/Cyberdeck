import { normalizeName } from '../format/names'
import { CLOCK_COUNTERS, type Counter, type Environment } from '../format/storyFormat'
import { unitsFromSaved as unitsOf } from '../format/counterNumbers'
import type { CounterDeclaration, StoryNode } from '../importer/importTypes'
import { placeholdersOfNode } from '../importer/storyNodes'
import { cardCounterNamed, cardCounterOf, type FoeCountersProject } from '../format/foeCounters'

/** The project's counters plus those the import declares or adds to, looked up by name ignoring case. */
export class CounterRegistry {
    private readonly counters: Counter[]
    /** The stats and the cards a foe card's counter is found among, `HP of Rat A`, once the characters are known. */
    private foeCounters: FoeCountersProject | null = null

    constructor(
        existing: readonly Counter[],
        private readonly environment: Environment,
        private readonly isDecision: (name: string) => boolean = () => false,
        private readonly isFoeCounter: (name: string) => boolean = () => false,
    ) {
        this.counters = [...existing]
    }

    /** The stats, characters and decisions a foe card's counter is found by from now on: no counter is made for one. */
    findFoeCountersIn(project: FoeCountersProject) {
        this.foeCounters = project
    }

    /** A declaration: creates the counter, or gives one declared again its initial value, keeping its identifier and former names. */
    declare(name: string, initial: number, lasting: boolean, decimals = 0) {
        const existing = this.get(name)
        const counter: Counter = {
            id: existing?.id ?? this.environment.createId(),
            name,
            initial: unitsOf(initial, { decimals }),
            ...(decimals === 0 ? {} : { decimals }),
            ...(lasting ? { lasting: true as const } : {}),
            ...(existing?.formerNames === undefined ? {} : { formerNames: existing.formerNames }),
        }

        if (existing === undefined) {
            this.counters.push(counter)
        } else {
            this.counters[this.counters.indexOf(existing)] = counter
        }
    }

    /** An `[add]` or an `[ask number]`: makes the counter it names when nobody declared it, starting at 0. */
    use(name: string, decimals = 0) {
        if (!this.isFoeCounter(name) && this.get(name) === undefined) {
            this.counters.push({ id: this.environment.createId(), name, initial: 0, implicit: true, ...(decimals === 0 ? {} : { decimals }) })
        }
    }

    /**
     * A counter by name. A counter of the clock is made when first named, unless a decision bears that
     * name.
     */
    get(name: string): Counter | undefined {
        const found = this.counters.find(candidate => normalizeName(candidate.name) === normalizeName(name)) ?? this.foeCounter(name)
        const clock = CLOCK_COUNTERS.find(candidate => normalizeName(candidate.name) === normalizeName(name))

        if (found !== undefined || clock === undefined || this.isDecision(name)) {
            return found
        }
        const counter: Counter = { id: this.environment.createId(), name: clock.name, initial: 0, implicit: true, clock: clock.clock }

        this.counters.push(counter)
        return counter
    }

    /** A foe card's counter, `HP of Rat A` or `HP of {Aim}`: listed with no other, its identifier made from the card. */
    private foeCounter(name: string): Counter | undefined {
        const counterId = this.foeCounters === null || !this.isFoeCounter(name) ? undefined : cardCounterNamed(this.foeCounters, name)

        return this.foeCounters === null || counterId === undefined ? undefined : cardCounterOf(this.foeCounters, counterId)
    }

    find(name: string): Counter {
        const counter = this.get(name)

        if (counter === undefined) {
            throw new Error(`Unknown counter "${name}": check the import with checkReferences before storing it`)
        }
        return counter
    }

    all(): Counter[] {
        return this.counters
    }
}

/**
 * The project's counters with those the import declares, those its `[add]`, grids and `[ask number]`
 * count in, and the clock's counters its text shows: `{hour}` makes the counter as one tested would.
 */
export function countersOfImport(
    existing: readonly Counter[],
    declarations: readonly CounterDeclaration[],
    nodes: readonly StoryNode[],
    environment: Environment,
    isDecision: (name: string) => boolean,
    isFoeCounter: (name: string) => boolean = () => false,
): CounterRegistry {
    const counters = new CounterRegistry(existing, environment, isDecision, isFoeCounter)

    for (const declaration of declarations) {
        counters.declare(declaration.name, declaration.initial, declaration.lasting, declaration.decimals)
    }

    for (const node of nodes) {
        useCountersOf(node, counters)
    }
    const clockNames = new Set(CLOCK_COUNTERS.map(clock => normalizeName(clock.name)))

    for (const node of nodes) {
        placeholdersOfNode(node).filter(name => clockNames.has(normalizeName(name))).forEach(name => counters.get(name))
    }
    return counters
}

function useCountersOf(node: StoryNode, counters: CounterRegistry) {
    if (node.type === 'add' || node.type === 'grid') {
        counters.use(node.counter)

        if (node.type === 'grid' && node.marking !== undefined) {
            counters.use(node.marking)
        }
    } else if (node.type === 'askNumber') {
        counters.use(node.counter, node.decimals)
    }
}
