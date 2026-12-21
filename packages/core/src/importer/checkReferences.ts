import { ENDINGS_REACHED } from '../format/storyFormat'
import { listPlaceSplitter } from '../format/lists'
import { normalizeName } from '../format/names'
import type { ImportProblem, ImportResult, StoryNode } from './importTypes'
import type { KnownNames } from './knownNames'
import { importedNodesOf, placeholdersOfNode, textsOfNode } from './storyNodes'
import { GENDERS, readAgreement } from '../format/grammaticalGender'
import { placeholdersAsWritten } from '../format/textValues'
import { checkCondition, nameAndValueProblem, referenceProblem, type ReferenceContext } from './referenceContext'
import { isFoeCounterName } from '../format/foeCounters'
import { cardDecisionsOf } from './cardDecisions'
import { offeredDecision, offeredDecisions, type OfferedDecision } from './offeredDecisions'
import { checkDungeonReferences, walkProblems } from './referenceDungeons'
import { addClockCounters, checkCounterClashes, checkCounters, checkDecisions, counterDecimals, type DeclaredDecisions } from './referenceDeclarations'
import { checkNodeReferences, checkTagValues } from './referenceNodes'
import { checkScenes, checkStyles } from './sceneAndStyleReferences'

const NO_KNOWN_NAMES: KnownNames = { decisions: [] }

/**
 * Checks the names an import uses:
 * - decisions and their values in choices, conditions, `[set]` and `[unset]`;
 * - endings and memories in conditions;
 * - scenes in `[play]`.
 *
 * Names are compared ignoring case. A memory or ending may be tested before the place that names it,
 * since the next playthrough is the point. One named nowhere, in the import or the project, is a
 * typo.
 *
 * A choice on a decision nobody declared declares it, with the values of its options. Writers only
 * need `[decision: …]` to fix the values in advance. A picture tag naming a decision's value,
 * `[bg: {Place}]`, takes such a decision too. An `[add]` makes a counter the same way, starting at 0.
 * A counter takes numbers where a decision takes values, as in `[set: Trust = 3]` and
 * `Trust is 3`. No decision bears a counter's name.
 */
export function checkReferences(result: ImportResult, knownNames: KnownNames = NO_KNOWN_NAMES): ImportProblem[] {
    const problems: ImportProblem[] = []
    const decisions = checkDecisions(result, knownNames.decisions, problems)
    const allNodes = importedNodesOf(result)
    const counters = checkCounters(result, allNodes, knownNames.counters ?? [], problems)

    problems.push(...checkCounterClashes(result, allNodes, counters, decisions.known))
    problems.push(...addClockCounters(result, allNodes, knownNames, counters))
    problems.push(...checkScenes(result, knownNames.scenes ?? []))
    problems.push(...checkStyles(result, allNodes, knownNames.styles ?? [], knownNames.styleClasses ?? []))
    const knownOffers = { dungeons: (knownNames.dungeons ?? []).map(dungeon => dungeon.name), stopValues: knownNames.stopWalkingValues ?? [] }

    problems.push(...checkChoiceValues(offeredDecisions(allNodes, result.dungeons, knownOffers), decisions))
    // After the choices, which declare the decisions nobody else did: a picture tag may name one, before or after its choice.
    problems.push(...checkTagValues(allNodes, new Set(decisions.values.keys()), counters))

    // Lists are the project's and those declared here. A place is written after a list's name, as in
    // `Board Cell`.
    const listNames = [...knownNames.lists ?? [], ...(result.lists ?? []).map(declaration => declaration.name)]
    const placeOf = listPlaceSplitter(listNames)
    const statsNamed = [
        ...(knownNames.foeStats ?? []),
        ...(result.foeStats ?? []).map(declaration => ({ character: declaration.character, stats: declaration.stats.map(stat => stat.name) })),
    ]
    const isFoeCounter = (name: string) => isFoeCounterName(statsNamed, decision => decisions.values.has(normalizeName(decision)), name)
    const context: ReferenceContext = {
        decisionValues: decisions.values,
        counters,
        isFoeCounter,
        cardDecisions: cardDecisionsOf(allNodes),
        memories: new Set([...(knownNames.memories ?? []).map(normalizeName), ...memoriesRemembered(allNodes)]),
        endings: new Set([...(knownNames.endings ?? []).map(normalizeName), ...endingsReached(allNodes)]),
        decimalsByCounter: counterDecimals(result, allNodes, knownNames.counters ?? []),
        isList: name => listNames.some(list => normalizeName(list) === normalizeName(name)),
        placeOf,
        problems,
    }

    for (const chapter of result.chapters) {
        checkCondition(context, chapter.condition, chapter.sourceLine + 1)
    }

    for (const node of allNodes) {
        checkNodeReferences(context, node)
    }
    checkDungeonReferences(result, context, knownNames.scenes ?? [], allNodes)
    problems.push(...walkProblems(result, allNodes, knownNames.dungeons ?? []))
    problems.push(...checkShown(result, context))
    problems.push(
        ...checkPlaceholders(
            result,
            allNodes,
            knownNames.askedNames ?? [],
            new Set([...decisions.values.keys(), ...counters]),
            name => placeOf(name) !== null || isFoeCounter(name),
        ),
    )
    const asked = askedNamesOf(allNodes, knownNames.askedNames ?? [])

    problems.push(...checkAgreements(
        allNodes,
        name => decisions.values.has(normalizeName(name)),
        name => asked.has(normalizeName(name)) || counters.has(normalizeName(name)) || placeOf(name) !== null || isFoeCounter(name),
    ))
    return problems.sort((first, second) => first.line - second.line)
}

/**
 * The options of choices: on a declared decision, each must be one of its values. A choice on a
 * decision nobody declared gives it the values of its options, added to those of other choices. A
 * code offers its decision `right` and `wrong` the same way, and a dungeon its ways out.
 */
function checkChoiceValues(offers: readonly OfferedDecision[], decisions: DeclaredDecisions): ImportProblem[] {
    return offers.flatMap(offered => {
        const decisionName = normalizeName(offered.decision)
        const values = decisions.values.get(decisionName) ?? new Set<string>()

        if (decisions.declared.has(decisionName)) {
            return offered.values.filter(option => !values.has(normalizeName(option.value)))
                .map(option => nameAndValueProblem('unknownDecisionValue', option.line, { name: offered.decision, value: option.value }))
        }
        offered.values.forEach(option => values.add(normalizeName(option.value)))
        decisions.values.set(decisionName, values)
        return []
    })
}

/** The names asked for, those of the project and those this import asks, normalized. */
function askedNamesOf(allNodes: readonly StoryNode[], knownAskedNames: readonly string[]): Set<string> {
    return new Set([...knownAskedNames, ...allNodes.flatMap(node => node.type === 'ask' ? [node.name] : [])].map(normalizeName))
}

function memoriesRemembered(allNodes: readonly StoryNode[]): string[] {
    return allNodes.flatMap(node => node.type === 'remember' && node.forget !== true ? [normalizeName(node.name)] : [])
}

function endingsReached(allNodes: readonly StoryNode[]): string[] {
    return allNodes.flatMap(node => node.type === 'ending' ? [normalizeName(node.name)] : [])
}

/** `[shown]` names decisions and counters, or the endings reached. */
function checkShown(result: ImportResult, context: ReferenceContext): ImportProblem[] {
    const isShowable = (name: string) => name === ENDINGS_REACHED || context.decisionValues.has(name) || context.counters.has(name)

    return result.shown.flatMap(declaration => declaration.names
        .filter(name => !isShowable(normalizeName(name)))
        .map(name => referenceProblem('unknownShown', declaration.sourceLine, name)))
}

/**
 * `{Aim: ébloui | éblouie}`: words agreeing with the gender of a decision's value, a form for each gender at most
 * (`GENDERS`), none empty. One naming a counter or a name asked for, which have no gender, is reported; one naming
 * nothing the story keeps is left to `checkPlaceholders`.
 */
function checkAgreements(allNodes: readonly StoryNode[], isDecision: (name: string) => boolean, isGenderless: (name: string) => boolean): ImportProblem[] {
    return allNodes.flatMap(node => textsOfNode(node).flatMap(placeholdersAsWritten).flatMap(written => {
        const agreement = readAgreement(written)
        const isInvalid = agreement !== null && (isGenderless(agreement.name)
            || (isDecision(agreement.name) && (agreement.forms.length > GENDERS.length || agreement.forms.includes(''))))

        return isInvalid ? [referenceProblem('invalidAgreement', node.sourceLine, `{${written}}`)] : []
    }))
}

/**
 * `{…}` in a page, a speaker or an option naming nothing the story keeps: no name asked for, no
 * counter (a list's place and a foe card's counter included), no decision. A name asked for that is also a counter's or a decision's is reported where
 * it is asked: `{…}` could not tell which is meant.
 */
function checkPlaceholders(
    result: ImportResult,
    allNodes: readonly StoryNode[],
    knownAskedNames: readonly string[],
    counterAndDecisionNames: ReadonlySet<string>,
    isPlaceOrFoeCounter: (name: string) => boolean,
): ImportProblem[] {
    const asks = allNodes.flatMap(node => node.type === 'ask' ? [node] : [])
    const asked = askedNamesOf(allNodes, knownAskedNames)
    const unknown = allNodes.flatMap(node => [...new Set(placeholdersOfNode(node))]
        .filter(name => !asked.has(normalizeName(name)) && !counterAndDecisionNames.has(normalizeName(name)) && !isPlaceOrFoeCounter(name))
        .map((name): ImportProblem => ({ severity: 'error', code: 'unknownValue', line: node.sourceLine, subject: name })))
    const taken = asks.filter(node => counterAndDecisionNames.has(normalizeName(node.name)))
        .map((node): ImportProblem => ({ severity: 'error', code: 'askedNameTaken', line: node.sourceLine, subject: node.name }))
    // A counter or a decision this text makes, named as a name asked in another chapter.
    const askedElsewhere = new Set(knownAskedNames.map(normalizeName))
    const named = [
        ...result.decisions.map(declaration => ({ name: declaration.name, line: declaration.sourceLine })),
        ...result.counters.map(declaration => ({ name: declaration.name, line: declaration.sourceLine })),
        ...allNodes.flatMap(node => {
            const name = node.type === 'add' ? node.counter : node.type === 'set' ? node.decision : offeredDecision(node)?.decision

            return name === undefined ? [] : [{ name, line: node.sourceLine }]
        }),
    ]
    const reported = new Set<string>()
    const clashing = named.filter(entry => {
        const key = normalizeName(entry.name)
        const isNew = askedElsewhere.has(key) && !reported.has(key)

        reported.add(key)
        return isNew
    }).map((entry): ImportProblem => ({ severity: 'error', code: 'nameIsAsked', line: entry.line, subject: entry.name }))

    return [...unknown, ...taken, ...clashing]
}
