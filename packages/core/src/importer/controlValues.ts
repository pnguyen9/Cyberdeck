import { isAskableName, MAXIMUM_ASKED_NAME_LENGTH } from '../format/textValues'
import { codeLength, MAXIMUM_CODE_LENGTH } from '../format/codes'
import { required } from '../shared/required'
import { normalizeName } from '../format/names'
import { subjectOf, type ControlContext, type ControlHandler, type WrittenControl } from './controlContext'
import { readAddition, readAskCode, readAskNumber, readAssignment, readGauge } from './readControl'

function readSet({ text, line }: WrittenControl, context: ControlContext) {
    const assignment = readAssignment(text)

    if (assignment === null) {
        context.addProblem('error', 'invalidSet', line, text)
        return
    }
    context.addNodeAfterStage({ type: 'set', sourceLine: line, decision: assignment.name, value: assignment.value })
}

function readUnset({ text, line }: WrittenControl, context: ControlContext) {
    const assignment = text.includes('=') ? readAssignment(text) : text === '' ? null : { name: text, value: null }

    if (assignment === null) {
        context.addProblem('error', 'invalidUnset', line, text)
        return
    }
    context.addNodeAfterStage({ type: 'unset', sourceLine: line, decision: assignment.name, value: assignment.value })
}

/** `[add: Trust 2]` to a counter, or `[add: Queue = {Cell}]`: a value at the end of a list. */
function readAdd({ directive, text, line }: WrittenControl, context: ControlContext) {
    const appended = (directive.written ?? text).includes('=') ? readAssignment(directive.written ?? text) : null

    if (appended !== null) {
        context.addNodeAfterStage({ type: 'listAdd', sourceLine: line, list: appended.name, value: appended.value })
        return
    }
    const addition = readAddition(text)

    if (addition === null) {
        context.addProblem('error', 'invalidAdd', line, subjectOf(text))
        return
    }
    context.addNodeAfterStage({
        type: 'add',
        sourceLine: line,
        counter: addition.name,
        amount: addition.amount,
        ...(addition.from === undefined ? {} : { from: addition.from }),
    })
}

function readShuffle({ text, line }: WrittenControl, context: ControlContext) {
    if (text.trim() === '') {
        context.addProblem('error', 'invalidList', line)
        return
    }
    context.addNodeAfterStage({ type: 'shuffle', sourceLine: line, list: text.trim() })
}

/** `[sort: Turns = places of Speed, highest first]`, or `lowest first`; `[sort: Marching = members of the party]`. */
function readSort({ directive, text, line }: WrittenControl, context: ControlContext) {
    const members = /^(.+?)\s*=\s*members\s+of\s+the\s+party$/i.exec(directive.written ?? text)

    if (members !== null) {
        context.addNodeAfterStage({ type: 'sortMembers', sourceLine: line, list: required(members[1]).trim() })
        return
    }
    const sort = /^(.+?)\s*=\s*places\s+of\s+(.+?)\s*(?:,\s*|\s+)(highest|lowest)\s+first$/i.exec(directive.written ?? text)

    if (sort === null) {
        context.addProblem('error', 'invalidSort', line, subjectOf(text))
        return
    }
    context.addNodeAfterStage({
        type: 'sort',
        sourceLine: line,
        list: required(sort[1]).trim(),
        from: required(sort[2]).trim(),
        order: required(sort[3]).toLowerCase() as 'highest' | 'lowest',
    })
}

/** `[take: Card = first of Deck]`. */
function readTake({ directive, text, line }: WrittenControl, context: ControlContext) {
    const take = /^(.+?)\s*=\s*(first|last)\s+of\s+(.+)$/i.exec(directive.written ?? text)

    if (take === null) {
        context.addProblem('error', 'invalidTake', line, subjectOf(text))
        return
    }
    context.addNodeAfterStage({
        type: 'take',
        sourceLine: line,
        into: required(take[1]).trim(),
        end: required(take[2]).toLowerCase() as 'first' | 'last',
        list: required(take[3]).trim(),
    })
}

/** `[ask: Name = Alex]`: a name players type, proposed as the one after `=`. */
function readAsk({ text, line }: WrittenControl, context: ControlContext) {
    const assignment = text.includes('=') ? readAssignment(text) : { name: text, value: '' }

    if (assignment === null || !isAskableName(assignment.name) || Array.from(assignment.value).length > MAXIMUM_ASKED_NAME_LENGTH) {
        context.addProblem('error', 'invalidAsk', line, subjectOf(text))
        return
    }
    context.addNodeAfterStage({
        type: 'ask',
        sourceLine: line,
        name: assignment.name,
        defaultName: assignment.value === '' ? null : assignment.value,
    })
}

function readAskedNumber({ directive, text, line }: WrittenControl, context: ControlContext) {
    const asked = readAskNumber(directive.written ?? text, name => context.isValueKnown(normalizeName(name)))

    if (asked === null) {
        context.addProblem('error', 'invalidAskNumber', line, subjectOf(text))
        return
    }
    context.addNodeAfterStage({
        type: 'askNumber',
        sourceLine: line,
        counter: asked.counter,
        ...(asked.shownAs === undefined ? {} : { shownAs: asked.shownAs }),
        defaultAmount: asked.defaultAmount,
        decimals: asked.decimals,
        minimum: asked.minimum,
        maximum: asked.maximum,
    })
}

/**
 * `[ask code: Vault door = swordfish | sword fish]`, `, exact` at the end: the decision and the
 * answers taken as right, as written. A code without an answer, or one no player could type, is reported.
 */
function readAskedCode({ directive, text, line }: WrittenControl, context: ControlContext) {
    const asked = readAskCode(directive.written ?? text, name => context.isValueKnown(normalizeName(name)))

    if (asked === null) {
        context.addProblem('error', 'invalidAskCode', line, subjectOf(text))
        return
    }
    const { decision, shownAs, answers, exact } = asked

    if (answers.length === 0) {
        context.addProblem('error', 'codeWithoutAnswer', line, decision)
    }

    for (const answer of answers.filter(candidate => codeLength(candidate) > MAXIMUM_CODE_LENGTH)) {
        context.addProblem('error', 'codeTooLong', line, answer)
    }
    context.addNodeAfterStage({ type: 'askCode', sourceLine: line, decision, ...(shownAs === undefined ? {} : { shownAs }), answers, exact })
}

function readGaugeDirective({ directive, text, line }: WrittenControl, context: ControlContext) {
    const reading = readGauge(directive.written ?? text)

    if ('problem' in reading) {
        context.addProblem('error', reading.problem, line, subjectOf(reading.subject))
        return
    }
    context.addNodeAfterStage({ type: 'gauge', sourceLine: line, ...reading.gauge })
}

/** Directives changing what decisions, counters and lists hold, or showing a counter. */
export const VALUE_HANDLERS: Readonly<Record<string, ControlHandler>> = {
    set: readSet,
    unset: readUnset,
    add: readAdd,
    shuffle: readShuffle,
    sort: readSort,
    take: readTake,
    ask: readAsk,
    'ask number': readAskedNumber,
    'ask code': readAskedCode,
    gauge: readGaugeDirective,
}
