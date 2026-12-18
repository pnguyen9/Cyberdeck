import { GAUGE_COLORS, MAXIMUM_CODE_LENGTH, type ImportProblem, type ImportProblemCode } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { messagesIn, type Messages } from './messages'

type ProblemTexts = Messages['problem']

/** A problem's subject and suggestion, empty when the importer gives none. */
interface ProblemWords {
    readonly subject: string
    readonly suggestion: string
}

/** A message with one wording for a directive written empty and one quoting what was written. */
interface BlankOrWritten {
    readonly blank: string
    readonly written: (parameters: { readonly subject: string }) => string
}

/** A declaration made twice, either both in one text or the other one elsewhere. */
interface TwiceOrElsewhere {
    readonly twice: (parameters: { readonly subject: string }) => string
    readonly elsewhere: (parameters: { readonly subject: string; readonly suggestion: string }) => string
}

const blankOrWritten = (message: BlankOrWritten, { subject }: ProblemWords) => subject === '' ? message.blank : message.written({ subject })

const twiceOrElsewhere = (message: TwiceOrElsewhere, { subject, suggestion }: ProblemWords) =>
    suggestion === '' ? message.twice({ subject }) : message.elsewhere({ subject, suggestion })

/** The importer joins a name and its value with ": " in the subject of these problems. */
function nameAndValue(subject: string): readonly [string, string] {
    const [name = '', value = ''] = subject.split(': ')

    return [name, value]
}

type StageDirectiveKey = Exclude<keyof ProblemTexts['invalidStageDirective'], 'anyOther'>

/** Message keys spell a directive's spaces as hyphens, so a directive written with hyphens matches none. */
function invalidStageDirective(text: ProblemTexts, { subject }: ProblemWords): string {
    const key = subject.replaceAll(' ', '-')
    const known = !subject.includes('-') && key !== 'anyOther' && Object.hasOwn(text.invalidStageDirective, key)

    return known
        ? text.invalidStageDirective[key as StageDirectiveKey]
        : text.invalidStageDirective.anyOther({ subject })
}

function counterTooPrecise(text: ProblemTexts, { subject, suggestion }: ProblemWords): string {
    const [counter, value] = nameAndValue(subject)

    return suggestion === '0'
        ? text.counterTooPrecise.wholeNumbers({ counter, value })
        : text.counterTooPrecise.decimals({ counter, kept: Number(suggestion), value })
}

const colors = GAUGE_COLORS.join(', ')

type ShapedMessage = (text: ProblemTexts, words: ProblemWords) => string

/** The problems worded from something other than their subject and suggestion alone. */
const SHAPED = {
    emptyDialogue: (text, { subject }) => subject === '' ? text.emptyDialogue.blank : text.emptyDialogue.written({ subject }),
    duplicateStyle: (text, words) => twiceOrElsewhere(text.duplicateStyle, words),
    duplicateDecision: (text, words) => twiceOrElsewhere(text.duplicateDecision, words),
    duplicateCounter: (text, words) => twiceOrElsewhere(text.duplicateCounter, words),
    invalidAdd: (text, words) => blankOrWritten(text.invalidAdd, words),
    invalidAsk: (text, words) => blankOrWritten(text.invalidAsk, words),
    invalidAskCode: (text, words) => blankOrWritten(text.invalidAskCode, words),
    invalidAskNumber: (text, words) => blankOrWritten(text.invalidAskNumber, words),
    invalidSharedPictures: (text, words) => blankOrWritten(text.invalidSharedPictures, words),
    invalidList: (text, words) => blankOrWritten(text.invalidList, words),
    invalidTake: (text, words) => blankOrWritten(text.invalidTake, words),
    invalidGauge: (text, { subject }) => subject === '' ? text.invalidGauge.blank({ colors }) : text.invalidGauge.written({ subject, colors }),
    gaugeWord: (text, { subject }) => text.gaugeWord({ subject, colors }),
    codeTooLong: (text, { subject }) => text.codeTooLong({ subject, maximumLength: MAXIMUM_CODE_LENGTH }),
    counterNeedsNumber: (text, { subject }) => {
        const [counter, value] = nameAndValue(subject)

        return text.counterNeedsNumber({ counter, value })
    },
    counterTooPrecise,
    decisionValueStillUsed: (text, { subject }) => {
        const [decision, value] = nameAndValue(subject)

        return text.decisionValueStillUsed({ decision, value })
    },
    invalidStageDirective,
} satisfies Partial<Record<ImportProblemCode, ShapedMessage>>

/** The problems whose message is a sentence alone or takes only their subject and suggestion. */
type PlainCode = Exclude<ImportProblemCode, keyof typeof SHAPED>
type PlainMessage = string | ((parameters: ProblemWords) => string)

/** What the writer reads for `problem`, in `locale`. */
export function problemMessage(problem: ImportProblem, locale: Locale): string {
    const text = messagesIn(locale).problem
    const words = { subject: problem.subject ?? '', suggestion: problem.suggestion ?? '' }
    const shaped = (SHAPED as Partial<Record<ImportProblemCode, ShapedMessage>>)[problem.code]

    if (shaped !== undefined) return shaped(text, words)

    const message: PlainMessage = text[problem.code as PlainCode]

    return typeof message === 'string' ? message : message(words)
}
