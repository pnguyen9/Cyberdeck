import { normalizeName } from '../format/names'
import type { Decision, DecisionValue, Environment } from '../format/storyFormat'
import type { DecisionDeclaration, DungeonDeclaration, StoryNode } from '../importer/importTypes'
import { offeredDecisions, type KnownOffers } from '../importer/offeredDecisions'

/** The project's decisions plus those the import adds, looked up by name ignoring case. */
export class DecisionRegistry {
    private readonly decisions: Decision[]

    constructor(existingDecisions: Decision[], private readonly environment: Environment) {
        this.decisions = existingDecisions.map(decision => ({ ...decision, values: [...decision.values] }))
    }

    /**
     * A declaration: creates the decision, or gives one declared again its values, those it already
     * had keeping their identifiers. Its former names stay. `checkReferences` made sure no value dropped is still used.
     */
    declare(name: string, valueNames: string[], multiple: boolean, lasting: boolean) {
        const index = this.decisions.findIndex(candidate => normalizeName(candidate.name) === normalizeName(name))
        const existing = this.decisions[index]
        // A value written twice, whatever its case, is one value.
        const distinctNames = valueNames.filter(
            (valueName, valueIndex) => valueNames.findIndex(other => normalizeName(other) === normalizeName(valueName)) === valueIndex,
        )
        const values = distinctNames.map(valueName => {
            const known = existing?.values.find(value => normalizeName(value.name) === normalizeName(valueName))

            return known ?? { id: this.environment.createId(), name: valueName }
        })
        const decision: Decision = {
            id: existing?.id ?? this.environment.createId(),
            name,
            multiple,
            values,
            ...(lasting ? { lasting: true as const } : {}),
            ...(existing?.formerNames === undefined ? {} : { formerNames: existing.formerNames }),
        }

        if (existing === undefined) {
            this.decisions.push(decision)
        } else {
            this.decisions[index] = decision
        }
    }

    /** A choice: makes the decision it names when nobody declared it, or adds the values it lacks to one made by choices. */
    offer(name: string, valueNames: readonly string[]) {
        let decision = this.decisions.find(candidate => normalizeName(candidate.name) === normalizeName(name))

        if (decision === undefined) {
            decision = { id: this.environment.createId(), name, multiple: false, values: [], implicit: true }
            this.decisions.push(decision)
        }

        for (const valueName of valueNames) {
            if (!decision.values.some(value => normalizeName(value.name) === normalizeName(valueName))) {
                decision.values.push({ id: this.environment.createId(), name: valueName })
            }
        }
    }

    get(name: string): Decision | undefined {
        const wanted = normalizeName(name)

        return this.decisions.find(candidate => normalizeName(candidate.name) === wanted)
    }

    has(name: string): boolean {
        return this.get(name) !== undefined
    }

    find(name: string): Decision {
        const decision = this.get(name)

        if (decision === undefined) {
            throw new Error(`Unknown decision "${name}": check the import with checkReferences before storing it`)
        }
        return decision
    }

    findValue(decision: Decision, valueName: string): DecisionValue {
        const value = decision.values.find(candidate => normalizeName(candidate.name) === normalizeName(valueName))

        if (value === undefined) {
            throw new Error(
                `Unknown value "${valueName}" of decision "${decision.name}": check the import with checkReferences before storing it`,
            )
        }
        return value
    }

    all(): Decision[] {
        return this.decisions
    }
}

/** The project's decisions with those the import declares, then those its choices, codes and dungeons offer. */
export function decisionsOfImport(
    existing: Decision[],
    declarations: readonly DecisionDeclaration[],
    nodes: readonly StoryNode[],
    environment: Environment,
    dungeons: readonly DungeonDeclaration[] = [],
    knownOffers?: KnownOffers,
): DecisionRegistry {
    const decisions = new DecisionRegistry(existing, environment)

    for (const declaration of declarations) {
        decisions.declare(declaration.name, declaration.values, declaration.multiple, declaration.lasting)
    }

    for (const offered of offeredDecisions(nodes, dungeons, knownOffers)) {
        decisions.offer(offered.decision, offered.values.map(({ value }) => value))
    }
    return decisions
}
