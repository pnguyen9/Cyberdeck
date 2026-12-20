import { valueNamedIn } from '../format/valueTags'
import { normalizeName } from '../format/names'
import type { AskBound, ImportProblem, StoryNode } from './importTypes'
import { decimalsOf, readDraw } from './readControl'
import { STAGE_KEYWORDS } from './stageDirectives'
import { required } from '../shared/required'
import {
    checkCondition,
    checkCounter,
    checkCounterValue,
    checkList,
    checkListValue,
    checkPlace,
    checkPrecision,
    checkValue,
    isCounter,
    isDecision,
    referenceProblem,
    report,
    type ReferenceContext,
} from './referenceContext'

/** Tags showing a picture, which a decision's value may name: besides a character's own, `[marie: {Mood}]`. */
/**
 * The tags that may name something by a decision's value: a picture, `[bg: {Place}]`, or a foe's card, `[flash: red on {Aim}]`,
 * `[foes: add {Kind}]`.
 */
const VALUE_TAGS: ReadonlySet<string> = new Set(['enter', 'bg', 'background', 'illustration', 'cg', 'shake', 'flash', 'frame', 'overlay', 'foes'])

type NodeOf<Type extends StoryNode['type']> = Extract<StoryNode, { type: Type }>

type NodeCheck<Type extends StoryNode['type']> = (context: ReferenceContext, node: NodeOf<Type>) => void

/** A number written with no more decimals than the counter it bounds keeps, or a counter that exists. */
function checkBound(context: ReferenceContext, counter: string, bound: AskBound | null | undefined, line: number): void {
    if (bound?.type === 'amount') {
        checkPrecision(context, counter, decimalsOf(bound.amount), String(bound.amount), line)
    } else if (bound?.type === 'counter') {
        checkCounter(context, bound.counter, line)
    }
}

function checkSet(context: ReferenceContext, node: NodeOf<'set'>): void {
    const setPlace = context.placeOf(node.decision)
    const copied = valueNamedIn(node.value)

    if (copied !== null && context.cardDecisions.has(normalizeName(copied)) && (setPlace !== null || isCounter(context, node.decision))) {
        // A card picked on the cards, `[set: First foe = {Aim}]`: a place of a list keeps words, a counter a number.
        report(context, 'cardNeedsDecision', node.sourceLine, node.decision, copied)
        return
    }

    if (setPlace !== null) {
        // A place of a list given a value: `[set: Board Cell = {Animal}]`.
        checkPlace(context, setPlace.place, node.sourceLine)
        checkListValue(context, node.value, node.sourceLine)
        return
    }

    if (isCounter(context, node.decision)) {
        checkCounterValue(context, node.decision, node.value, node.sourceLine, true)
        return
    }
    const draw = readDraw(node.value)

    if (copied !== null) {
        // A value named like another decision's: both must be decisions.
        for (const named of [node.decision, copied]) {
            if (!isDecision(context, named)) {
                report(context, isCounter(context, named) ? 'tagValueNeedsDecision' : 'unknownDecision', node.sourceLine, named)
            }
        }
    } else if (draw !== null) {
        // A value drawn at random: the decision, and the one whose values are left out, must be known.
        for (const named of [node.decision, ...(draw.notIn === null ? [] : [draw.notIn])]) {
            if (!isDecision(context, named)) {
                report(context, 'unknownDecision', node.sourceLine, named)
            }
        }
    } else {
        checkValue(context, node.decision, node.value, node.sourceLine)
    }
}

function checkUnset(context: ReferenceContext, node: NodeOf<'unset'>): void {
    if (context.isList(node.decision)) {
        return
    }

    if (isCounter(context, node.decision)) {
        report(context, 'unsetCounter', node.sourceLine, node.decision)
    } else if (node.value !== null) {
        checkValue(context, node.decision, node.value, node.sourceLine)
    } else if (!isDecision(context, node.decision)) {
        report(context, 'unknownDecision', node.sourceLine, node.decision)
    }
}

const NODE_CHECKS: { [Type in StoryNode['type']]?: NodeCheck<Type> } = {
    condition: (context, node) => {
        node.branches.forEach(branch => { checkCondition(context, branch.condition, branch.sourceLine) })
    },
    choice: (context, node) => {
        node.options.forEach(option => { checkCondition(context, option.condition, option.sourceLine) })
    },
    set: checkSet,
    add: (context, node) => {
        if (node.from === undefined) {
            checkPrecision(context, node.counter, decimalsOf(node.amount), String(node.amount), node.sourceLine)
        } else {
            checkCounter(context, node.from.counter, node.sourceLine)
        }
    },
    askNumber: (context, node) => {
        checkPrecision(context, node.counter, decimalsOf(node.defaultAmount), String(node.defaultAmount), node.sourceLine)
        checkBound(context, node.counter, node.minimum, node.sourceLine)
        checkBound(context, node.counter, node.maximum, node.sourceLine)
    },
    gauge: (context, node) => {
        if (node.counter !== null) {
            checkCounter(context, node.counter, node.sourceLine)
            checkBound(context, node.counter, node.shown?.maximum, node.sourceLine)
        }
    },
    grid: (context, node) => {
        checkList(context, node.list, node.sourceLine)

        for (const size of [node.columns, node.rows]) {
            if (typeof size === 'string') {
                checkCounter(context, size, node.sourceLine)
            }
        }
    },
    listAdd: (context, node) => {
        checkList(context, node.list, node.sourceLine)
        checkListValue(context, node.value, node.sourceLine)
    },
    shuffle: (context, node) => {
        checkList(context, node.list, node.sourceLine)
    },
    sort: (context, node) => {
        checkList(context, node.list, node.sourceLine)
        checkList(context, node.from, node.sourceLine)
    },
    take: (context, node) => {
        checkList(context, node.list, node.sourceLine)

        if (!isCounter(context, node.into) && !isDecision(context, node.into)) {
            report(context, 'invalidTake', node.sourceLine, node.into)
        }
    },
    unset: checkUnset,
    // A memory forgotten that nothing remembers is most likely misspelled, as one tested would be.
    remember: (context, node) => {
        if (node.forget === true && !context.memories.has(normalizeName(node.name))) {
            report(context, 'unknownMemory', node.sourceLine, node.name)
        }
    },
}

/**
 * A tag showing a picture may name it by a decision's value, as in `[card1: {Drawn}]`, and a tag aimed at a card the card.
 * No other tag can. `decisions` are the project's and those the import declares, without those its choices make.
 */
export function checkTagValues(
    allNodes: readonly StoryNode[],
    decisions: ReadonlySet<string>,
    counters: ReadonlySet<string>,
): ImportProblem[] {
    return allNodes.flatMap(node => {
        const directives =
            node.type === 'page' ? [...node.directivesBefore, ...node.inlineDirectives] : node.type === 'stage' ? node.directives : []

        return directives.flatMap(directive => [...directive.arguments.join(' ').matchAll(/\{([^{}]+)\}/g)].flatMap(([, braced]) => {
            const name = required(braced).trim()
            const showsPicture = VALUE_TAGS.has(directive.name) || !STAGE_KEYWORDS.includes(directive.name)

            if (!showsPicture) {
                return [referenceProblem('tagValueNotHere', node.sourceLine, `${directive.name}: {${name}}`)]
            }

            if (counters.has(normalizeName(name))) {
                return [referenceProblem('tagValueNeedsDecision', node.sourceLine, name)]
            }
            return decisions.has(normalizeName(name)) ? [] : [referenceProblem('unknownDecision', node.sourceLine, name)]
        }))
    })
}

/** The names a node uses: in its conditions, the decisions and counters it changes, the lists it reads. */
export function checkNodeReferences(context: ReferenceContext, node: StoryNode): void {
    const check = NODE_CHECKS[node.type] as NodeCheck<StoryNode['type']> | undefined

    check?.(context, node)
}
