import { GAUGE_COLORS, MAXIMUM_CODE_LENGTH, MAXIMUM_PLACE_NAME_LENGTH, type ImportProblem, type ImportProblemCode, type NameAndValue } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { directiveMessage } from './directiveMessages'
import { messagesIn, type Messages } from './messages'

type ProblemTexts = Messages['problem']

/** A problem's subject and suggestion, empty when the importer gives none. */
interface ProblemWords {
    readonly subject: string
    readonly suggestion: string
}

/** A problem's words, with the name and value it was given for, both empty when the importer gives none. */
interface NamedProblemWords extends ProblemWords {
    readonly nameAndValue: NameAndValue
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

/** A mark's `only if` that changes nothing, worded with the picture the square shows when it shows one. */
interface PictureOrAlone {
    readonly picture: (parameters: { readonly subject: string; readonly suggestion: string }) => string
    readonly alone: (parameters: { readonly subject: string }) => string
}

const pictureOrAlone = (message: PictureOrAlone, { subject, suggestion }: ProblemWords) =>
    suggestion === '' ? message.alone({ subject }) : message.picture({ subject, suggestion })

const blankOrWritten = (message: BlankOrWritten, { subject }: ProblemWords) => subject === '' ? message.blank : message.written({ subject })

const twiceOrElsewhere = (message: TwiceOrElsewhere, { subject, suggestion }: ProblemWords) =>
    suggestion === '' ? message.twice({ subject }) : message.elsewhere({ subject, suggestion })

/** The directive's own message, or the one for any other directive. */
function invalidStageDirective(text: ProblemTexts, { subject }: ProblemWords): string {
    const { anyOther, ...byDirective } = text.invalidStageDirective

    return directiveMessage(byDirective, subject) ?? anyOther({ subject })
}

function counterTooPrecise(text: ProblemTexts, { nameAndValue: { name: counter, value }, suggestion }: NamedProblemWords): string {
    return suggestion === '0'
        ? text.counterTooPrecise.wholeNumbers({ counter, value })
        : text.counterTooPrecise.decimals({ counter, kept: Number(suggestion), value })
}

const colors = GAUGE_COLORS.join(', ')
const NO_NAME_AND_VALUE: NameAndValue = { name: '', value: '' }

type ShapedMessage = (text: ProblemTexts, words: NamedProblemWords) => string

/** The problems worded from something other than their subject and suggestion alone. */
const SHAPED = {
    emptyDialogue: (text, words) => blankOrWritten(text.emptyDialogue, words),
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
    invalidSort: (text, words) => blankOrWritten(text.invalidSort, words),
    invalidMark: (text, words) => blankOrWritten(text.invalidMark, words),
    markConditionUnused: (text, words) => pictureOrAlone(text.markConditionUnused, words),
    invalidWalk: (text, words) => blankOrWritten(text.invalidWalk, words),
    invalidView: (text, words) => blankOrWritten(text.invalidView, words),
    invalidEveryStep: (text, words) => blankOrWritten(text.invalidEveryStep, words),
    invalidPlaceParty: (text, words) => blankOrWritten(text.invalidPlaceParty, words),
    invalidGauge: (text, { subject }) => subject === '' ? text.invalidGauge.blank({ colors }) : text.invalidGauge.written({ subject, colors }),
    gaugeWord: (text, { subject }) => text.gaugeWord({ subject, colors }),
    codeTooLong: (text, { subject }) => text.codeTooLong({ subject, maximumLength: MAXIMUM_CODE_LENGTH }),
    placeNameTooLong: (text, { subject }) => text.placeNameTooLong({ subject, maximumLength: MAXIMUM_PLACE_NAME_LENGTH }),
    counterNeedsNumber: (text, { nameAndValue: { name: counter, value } }) => text.counterNeedsNumber({ counter, value }),
    counterTooPrecise,
    decisionValueStillUsed: (text, { nameAndValue: { name: decision, value } }) => text.decisionValueStillUsed({ decision, value }),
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

    if (shaped !== undefined) return shaped(text, { ...words, nameAndValue: problem.nameAndValue ?? NO_NAME_AND_VALUE })

    const message: PlainMessage = text[problem.code as PlainCode]

    return typeof message === 'string' ? message : message(words)
}

/** Words each problem in the language `locale` gives at the time it is asked. */
export function problemWording(locale: () => Locale): (problem: ImportProblem) => string {
    return problem => problemMessage(problem, locale())
}
