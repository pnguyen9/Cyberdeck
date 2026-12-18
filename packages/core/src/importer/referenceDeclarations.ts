import { CLOCK_COUNTERS } from '../format/storyFormat'
import { normalizeName } from '../format/names'
import type { ImportProblem, ImportResult, StoryNode } from './importTypes'
import type { KnownDecision, KnownDefinition, KnownNames } from './knownNames'
import { offeredDecision } from './offeredDecisions'
import { nameAndValueProblem, referenceProblem } from './referenceContext'

/** The decisions an import may name before its choices are read. */
export interface DeclaredDecisions {
    /** Each decision and its values, normalised: the project's and those declared here. */
    values: Map<string, Set<string>>
    /** Decisions whose values are fixed: a choice may offer no other. */
    declared: Set<string>
    /** The project's decisions, by name normalised. */
    known: ReadonlyMap<string, KnownDecision>
}

/**
 * The decisions of the project and of the import. A decision declared twice, or declared here while a
 * chapter elsewhere declares it, is reported, as is a declaration dropping a value still used.
 */
export function checkDecisions(result: ImportResult, knownDecisions: readonly KnownDecision[], problems: ImportProblem[]): DeclaredDecisions {
    const values = new Map<string, Set<string>>()
    const declared = new Set<string>()
    const declare = (name: string, decisionValues: readonly string[]) => {
        values.set(normalizeName(name), new Set(decisionValues.map(normalizeName)))
        declared.add(normalizeName(name))
    }
    const known = new Map(knownDecisions.map(decision => [normalizeName(decision.name), decision]))

    for (const decision of knownDecisions) {
        if (decision.implicit === true) {
            values.set(normalizeName(decision.name), new Set(decision.values.map(normalizeName)))
        } else {
            declare(decision.name, decision.values)
        }
    }
    const declaredHere = new Set<string>()

    for (const decision of result.decisions) {
        const name = normalizeName(decision.name)
        const declaredIn = known.get(name)?.declaredIn

        if (declaredHere.has(name) || typeof declaredIn === 'string') {
            const elsewhere = declaredHere.has(name) ? undefined : declaredIn ?? undefined

            problems.push(referenceProblem('duplicateDecision', decision.sourceLine, decision.name, elsewhere))
            continue
        }
        declaredHere.add(name)
        declare(decision.name, decision.values)
        const kept = new Set(decision.values.map(normalizeName))

        for (const used of known.get(name)?.usedValues ?? []) {
            if (!kept.has(normalizeName(used))) {
                problems.push(nameAndValueProblem('decisionValueStillUsed', decision.sourceLine, { name: decision.name, value: used }))
            }
        }
    }
    return { values, declared, known }
}

/**
 * The names of every counter, normalised: the project's, those declared here and those an `[add]`
 * makes. A counter declared twice, or declared here while a chapter elsewhere declares it, is reported.
 */
export function checkCounters(
    result: ImportResult,
    allNodes: readonly StoryNode[],
    knownCounters: readonly KnownDefinition[],
    problems: ImportProblem[],
): Set<string> {
    const names = new Set(knownCounters.map(counter => normalizeName(counter.name)))
    const placeOf = new Map(knownCounters.flatMap(counter =>
        typeof counter.declaredIn === 'string' ? [[normalizeName(counter.name), counter.declaredIn] as const] : []))
    const declaredHere = new Set<string>()

    for (const declaration of result.counters) {
        const name = normalizeName(declaration.name)

        if (declaredHere.has(name) || placeOf.has(name)) {
            const place = declaredHere.has(name) ? '' : placeOf.get(name) ?? ''

            problems.push(referenceProblem('duplicateCounter', declaration.sourceLine, declaration.name, place === '' ? undefined : place))
        }
        declaredHere.add(name)
        names.add(name)
    }

    for (const node of allNodes) {
        if (node.type === 'add' || node.type === 'askNumber' || node.type === 'grid') {
            names.add(normalizeName(node.counter))
        }

        if (node.type === 'grid' && node.marking !== undefined) {
            names.add(normalizeName(node.marking))
        }
    }
    return names
}

/** A counter bearing a decision's name: a choice on it, or a declaration, would make it a decision as well. */
export function checkCounterClashes(
    result: ImportResult,
    allNodes: readonly StoryNode[],
    counters: ReadonlySet<string>,
    knownDecisions: ReadonlyMap<string, KnownDecision>,
): ImportProblem[] {
    return [...counters].flatMap(name => {
        const clash = result.decisions.find(declaration => normalizeName(declaration.name) === name)
            ?? allNodes.find(node => offersDecision(node, name))

        if (clash === undefined && !knownDecisions.has(name)) {
            return []
        }
        const written = firstCounterWritten(result, allNodes, name)

        return [referenceProblem('counterNamedLikeDecision', clash?.sourceLine ?? written?.line ?? 1, written?.name ?? name)]
    })
}

/** Whether a choice or a code makes the decision named, normalised. */
function offersDecision(node: StoryNode, name: string): boolean {
    const offered = offeredDecision(node)

    return offered !== null && normalizeName(offered.decision) === name
}

/**
 * Adds the clock's counters, for names no decision and no counter of the story bears: tested and
 * shown, never changed but by the clock. A story changing one is reported.
 */
export function addClockCounters(
    result: ImportResult,
    allNodes: readonly StoryNode[],
    knownNames: KnownNames,
    counters: Set<string>,
): ImportProblem[] {
    const decisionNames = new Set([
        ...knownNames.decisions.map(decision => normalizeName(decision.name)),
        ...result.decisions.map(declaration => normalizeName(declaration.name)),
        ...allNodes.flatMap(node => offeredDecision(node)?.decision ?? []).map(normalizeName),
    ])
    const ownCounters = new Set([
        ...result.counters.map(declaration => normalizeName(declaration.name)),
        ...(knownNames.counters ?? []).filter(counter => counter.clock !== true).map(counter => normalizeName(counter.name)),
    ])
    const clocks = CLOCK_COUNTERS.map(clock => normalizeName(clock.name)).filter(name => !decisionNames.has(name) && !ownCounters.has(name))

    return clocks.flatMap(name => {
        counters.add(name)
        return allNodes.flatMap(node => {
            const changed = node.type === 'add' || node.type === 'askNumber' ? node.counter : node.type === 'set' ? node.decision : null

            return changed !== null && normalizeName(changed) === name ? [referenceProblem('clockReadOnly', node.sourceLine, changed)] : []
        })
    })
}

/** The decimals each counter keeps, by name normalised: as declared here, or as the project has it, or as an `[ask number]` proposes. */
export function counterDecimals(result: ImportResult, allNodes: readonly StoryNode[], knownCounters: readonly KnownDefinition[]): Map<string, number> {
    const decimalsByCounter = new Map([
        ...knownCounters.map(counter => [normalizeName(counter.name), counter.decimals ?? 0] as const),
        ...result.counters.map(declaration => [normalizeName(declaration.name), declaration.decimals] as const),
    ])

    // A counter an `[ask number]` makes keeps the decimals of the number it proposes.
    for (const node of allNodes) {
        if (node.type === 'askNumber' && !decimalsByCounter.has(normalizeName(node.counter))) {
            decimalsByCounter.set(normalizeName(node.counter), node.decimals)
        }
    }
    return decimalsByCounter
}

/**
 * Where a counter is first written in the import, by its declaration or its first `[add]`, and its
 * name there. Undefined when only the project has it.
 */
function firstCounterWritten(
    result: ImportResult,
    allNodes: readonly StoryNode[],
    name: string,
): { line: number; name: string } | undefined {
    const declaration = result.counters.find(candidate => normalizeName(candidate.name) === name)

    if (declaration !== undefined) {
        return { line: declaration.sourceLine, name: declaration.name }
    }
    const addition = allNodes.find(node => node.type === 'add' && normalizeName(node.counter) === name)

    return addition?.type === 'add' ? { line: addition.sourceLine, name: addition.counter } : undefined
}
