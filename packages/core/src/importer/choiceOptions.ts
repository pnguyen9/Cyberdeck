import { normalizeName } from '../format/names'
import { required } from '../shared/required'
import { OPTION_WITH_VALUE } from './declaredValues'
import type { ChoiceNode, ChoiceOption, ImportProblem } from './importTypes'
import { asInTags, asWrittenWords, readCondition } from './readControl'

/** `[if: …]` on an option's line, before or after its text. */
const OPTION_CONDITION = /\[\s*if\s*:([^\]]*)\]/i

/** `[timeout]` on an option's line: the option taken when the time of the choice runs out. */
const OPTION_TIMEOUT = /\[\s*timeout\s*\]/i

/** `[cancel]` on an option's line: the option Escape, the right button and a two-finger tap press, shown as a Back button. */
const OPTION_CANCEL = /\[\s*cancel\s*\]/i

/**
 * An option's line as written, `>` taken off: its text, its value (the option's letter, `optionLetter`, when it names
 * none), its condition and its `[timeout]` and `[cancel]` marks. A condition that does not read is the problem told.
 */
export function readOptionLine(
    optionLine: string,
    lineNumber: number,
    optionLetter: string,
): { option: ChoiceOption; problem: ImportProblem | null } {
    const timeoutTag = OPTION_TIMEOUT.exec(optionLine)
    const cancelTag = OPTION_CANCEL.exec(optionLine)
    const withoutMarks = [timeoutTag, cancelTag].reduce((line, tag) => tag === null ? line : line.replace(tag[0], ' '), optionLine)
    const conditionTag = OPTION_CONDITION.exec(withoutMarks)
    const condition = conditionTag === null ? undefined : readCondition(asInTags(required(conditionTag[1])))
    const optionText = asWrittenWords(conditionTag === null ? withoutMarks : withoutMarks.replace(conditionTag[0], ' '))
    const optionWithValue = OPTION_WITH_VALUE.exec(optionText)

    return {
        option: {
            sourceLine: lineNumber,
            text: optionWithValue?.[1] ?? optionText,
            value: optionWithValue?.[2] === undefined ? optionLetter : asInTags(optionWithValue[2]),
            ...(condition === undefined ? {} : { condition }),
            ...(timeoutTag === null ? {} : { timeout: true as const }),
            ...(cancelTag === null ? {} : { cancel: true as const }),
        },
        problem: condition?.type === 'invalid' ? { severity: 'error', code: 'invalidCondition', line: lineNumber, subject: condition.text } : null,
    }
}

/**
 * What is wrong with the options of a choice once read: a timed choice without the option its time takes, an option
 * taken when no time runs, several of either; and more than one option marked `[cancel]`.
 */
export function choiceOptionProblems(choice: ChoiceNode): ImportProblem[] {
    const [firstTimeout, secondTimeout] = choice.options.filter(option => option.timeout === true)
    const secondCancel = choice.options.filter(option => option.cancel === true)[1]
    const problems: ImportProblem[] = []

    if (choice.timeLimitMs !== undefined && firstTimeout === undefined) {
        problems.push({ severity: 'error', code: 'timedChoiceWithoutTimeout', line: choice.sourceLine, subject: choice.decision })
    } else if (choice.timeLimitMs === undefined && firstTimeout !== undefined) {
        problems.push({ severity: 'error', code: 'timeoutWithoutTime', line: firstTimeout.sourceLine, subject: choice.decision })
    } else if (secondTimeout !== undefined) {
        problems.push({ severity: 'error', code: 'severalTimeouts', line: secondTimeout.sourceLine, subject: choice.decision })
    }

    if (secondCancel !== undefined) {
        problems.push({ severity: 'error', code: 'severalCancels', line: secondCancel.sourceLine, subject: choice.decision })
    }
    return problems
}

/**
 * How many options a player may be offered at once. Options under conditions giving the same value count once: they are
 * one answer, written for each case it may be offered in.
 */
export function optionsOfferedAtMost(options: readonly ChoiceOption[]): number {
    const conditional = options.filter(option => option.condition !== undefined)

    return options.length - conditional.length + new Set(conditional.map(option => normalizeName(option.value))).size
}
