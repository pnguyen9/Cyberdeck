import type { AskBound, Condition, CounterValue, Directive, GaugeNode } from './importTypes'
import {
    DEFAULT_GAUGE_PLACE,
    DUNGEON_SOUND_DIRECTIVES,
    GAUGE_COLORS,
    type CardRow,
    type GaugeColor,
    type GaugePlace,
    type ShownWhen,
} from '../format/storyFormat'
import { MAXIMUM_COUNTER_DECIMALS } from '../format/counterNumbers'
import { required } from '../shared/required'
import { isOneOf } from '../shared/isOneOf'
import { TAG_KEYWORDS } from '../format/tags'
import { readGenderMark, type Gender } from '../format/grammaticalGender'

/**
 * The `[shown…]` directives, each with when what it names is shown: `[shown: Bag]` always,
 * `[shown after an ending: …]`, `[shown while not zero: …]`.
 */
export const SHOWN_DIRECTIVES: Readonly<Record<string, ShownWhen>> = {
    shown: 'always',
    'shown after an ending': 'afterAnEnding',
    'shown while not zero': 'whileNotZero',
}

/**
 * The name of a directive written as `[at R: …]`, `R` being a mark of the dungeon above, the one
 * directive naming something before its colon.
 */
export const MARK_DIRECTIVE = 'at'

/**
 * The mark a directive's name holds, as written: `R` for `at R`. Null for any other name. The import and
 * the editor's tags both read `at R` as the directive `at`.
 */
export function markNamed(directiveName: string): string | null {
    return /^\s*at\s+(\S+)\s*$/i.exec(directiveName)?.[1] ?? null
}

/** Directives that shape the story rather than the stage. They must be alone on their line. */
export const CONTROL_DIRECTIVE_NAMES: ReadonlySet<string> = new Set([
    'decision',
    'decision multi',
    'decision lasting',
    'decision multi lasting',
    'counter',
    'counter lasting',
    'add',
    'ask',
    'ask number',
    'ask code',
    'gauge',
    'character',
    'list',
    'stats',
    'shuffle',
    'sort',
    'take',
    'timeout',
    'choice',
    'if',
    'else if',
    'else',
    TAG_KEYWORDS.end,
    'end if',
    'loop',
    'break',
    TAG_KEYWORDS.play,
    'only if',
    'set',
    'unset',
    'label',
    'jump',
    'ending',
    'remember',
    'forget',
    'dungeon',
    'walk',
    'view',
    MARK_DIRECTIVE,
    'every step',
    ...Object.values(DUNGEON_SOUND_DIRECTIVES),
    'stop walking',
    'place party',
    'observe',
    ...Object.keys(SHOWN_DIRECTIVES),
])

/**
 * What a declaration's directive declares, and how. For example, `decision multi lasting` declares
 * a decision of several values that the profile keeps. Null for a directive that declares neither a
 * decision nor a counter.
 */
export function declarationKind(directiveName: string): { kind: 'decision' | 'counter'; multiple: boolean; lasting: boolean } | null {
    const [kind, ...words] = directiveName.split(' ')
    const allowed = kind === 'decision' ? ['multi', 'lasting'] : kind === 'counter' ? ['lasting'] : null

    if (allowed === null || words.some((word, index) => !allowed.includes(word) || words.indexOf(word) !== index)) {
        return null
    }
    return { kind: kind as 'decision' | 'counter', multiple: words.includes('multi'), lasting: words.includes('lasting') }
}

export function isControlDirective(directive: Directive): boolean {
    return CONTROL_DIRECTIVE_NAMES.has(directive.name)
}

/** The text after the colon, as the writer typed it apart from spacing. */
export function argumentText(directive: Directive): string {
    return directive.arguments.join(' ')
}

/**
 * A name as tags read it: their words are split at spaces and commas, so `Yes, please` in a tag is
 * `Yes please`. Option lines are read whole: their values and conditions are made to match.
 */
export function asInTags(text: string): string {
    return text.replace(/,/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Words players read, as written: runs of spaces, tabs and line breaks become one space, while commas and
 * non-breaking spaces stay, so that `as l’horloge\u00a0: midi, minuit` keeps its French spacing and its comma.
 */
export function asWrittenWords(text: string): string {
    return text.replace(/[^\S\u00a0\u202f]+/g, ' ').trim()
}

/**
 * The name an ask tag fills and the name its field shows, `Riddle as Énigme`: the name is read whole, ` as ` and all,
 * when `isWholeName` knows it as one, `Same as before`.
 */
function readAskedName(written: string, isWholeName: (name: string) => boolean): { name: string; shownAs?: string } {
    const read = readShownAs(written)

    return read.shownAs !== undefined && isWholeName(written.trim()) ? { name: written.trim() } : read
}

/** ` as `, between a name and the words players read for it in the text's language: `Rat as le rat`. */
const SHOWN_AS = /\s+as\s+/i

/** `Rat as le rat` → the name, and the words players read for it when the text gives some. */
export function readShownAs(written: string): { name: string; shownAs?: string } {
    const at = SHOWN_AS.exec(written)
    const shownAs = at === null ? '' : written.slice(at.index + at[0].length).trim()

    return at === null || shownAs === '' ? { name: written.trim() } : { name: written.slice(0, at.index).trim(), shownAs }
}

/**
 * `Confession = Accept | Refuse | Ignore`, as written → the values' names as written, each with the words players read
 * for it when the text gives some (`Rat as le rat`). Null when the decision's name or its values are missing.
 */
export function readWrittenDecisionValues(written: string): { name: string; values: { name: string; shownAs?: string }[] } | null {
    const assignment = readAssignment(written)

    return assignment === null ? null : { name: assignment.name, values: assignment.value.split('|').map(readShownAs) }
}

/**
 * `Confession = Accept | Refuse | Ignore` → name and values. Null when either is missing. A value may give the words
 * players read for it in the text's language, `Foe = Rat as le rat | Moth as la teigne`: `shownAs`, by value, and
 * end them with its grammatical gender there, `Moth as la teigne (feminine)`, or `Moth (feminine)` without words:
 * `gender`, by value. A mark misspelt, `(féminin)`, is listed in `misspelt` and the words kept whole.
 * Names are read as tags read them, commas taken for spaces; the words after ` as ` run to the next `|` or the end
 * and keep their commas and non-breaking spaces (`asWrittenWords`), since only `|` ends them.
 */
export function readDecisionDeclaration(written: string): DecisionDeclarationRead | null {
    const declaration = readWrittenDecisionValues(written)
    const read = (declaration?.values ?? [])
        .map(value => {
            const marked = readGenderMark(asWrittenWords(value.shownAs ?? value.name))
            const words = value.shownAs === undefined ? '' : marked.words

            return { ...marked, name: asInTags(value.shownAs === undefined ? marked.words : value.name), shownAs: words }
        })
        .filter(value => value.name !== '')
    const shownAs = Object.fromEntries(read.flatMap(value => value.shownAs === '' ? [] : [[value.name, value.shownAs]]))
    const gender = Object.fromEntries(read.flatMap(value => value.gender === undefined ? [] : [[value.name, value.gender]]))
    const misspelt = read.flatMap(value => value.misspelt === undefined ? [] : [value.misspelt])
    const name = asInTags(declaration?.name ?? '')

    return name === '' || read.length === 0 ? null : { name, values: read.map(value => value.name), shownAs, gender, misspelt }
}

/** A decision's declaration as read: its name, its values, and by value the words players read and the gender. */
export interface DecisionDeclarationRead {
    name: string
    values: string[]
    shownAs: Record<string, string>
    gender: Record<string, Gender>
    /** Words in parentheses ending a value's words that look like a gender misspelt, `féminin`. */
    misspelt: string[]
}

/** A number as written in a tag: `3`, `-1`, `+2`, and with a point for decimals, `0.50`. */
export function readAmount(text: string): number | null {
    const amount = new RegExp(`^[+-]?\\d{1,12}(?:\\.\\d{1,${String(MAXIMUM_COUNTER_DECIMALS)}})?$`).test(text.trim())
        ? Number(text.trim())
        : Number.NaN

    return Number.isFinite(amount) ? amount : null
}

/** How many decimals a number is written with: `0.50` two, `3` none. */
export function decimalsWritten(text: string): number {
    return /\.(\d+)$/.exec(text.trim())?.[1]?.length ?? 0
}

/** How many decimals a number read from a tag holds, as the shortest writing of it shows them. */
export function decimalsOf(amount: number): number {
    return decimalsWritten(String(amount))
}

/**
 * `random`, `random not in Dealt` → a value of a decision drawn at random, leaving out the values
 * another decision holds. Null for anything else.
 */
export function readDraw(text: string): { notIn: string | null } | null {
    const draw = /^random(?:\s+not\s+in\s+(.+))?$/i.exec(text.trim())

    return draw === null ? null : { notIn: draw[1]?.trim() ?? null }
}

/**
 * `random 1 6` → the lowest and highest numbers to draw from. Null for anything else, or when the
 * highest is below the lowest.
 */
export function readRandom(text: string): { minimum: number; maximum: number } | null {
    const random = /^random\s+(\S+)\s+(\S+)$/i.exec(text.trim())
    const minimum = random === null ? null : readAmount(required(random[1]))
    const maximum = random === null ? null : readAmount(required(random[2]))

    return minimum === null || maximum === null || maximum < minimum ? null : { minimum, maximum }
}

/**
 * `Trust = 2` → name and initial value. `Trust` alone starts at 0. `Money = 1000.00` counts in
 * hundredths: the decimals written with the first number are those the counter keeps. Null without
 * a name, or with a value that is no number.
 */
export function readCounterDeclaration(text: string): { name: string; initial: number; decimals: number } | null {
    if (!text.includes('=')) {
        return text.trim() === '' ? null : { name: text.trim(), initial: 0, decimals: 0 }
    }
    const assignment = readAssignment(text)
    const initial = assignment === null ? null : readAmount(assignment.value)

    return assignment === null || initial === null ? null : { name: assignment.name, initial, decimals: decimalsWritten(assignment.value) }
}

/** `{Bet}`, `-{Bet}`, `{Bet} * 1.5` → another counter's value times a factor. Null for anything else. */
export function readCounterValue(text: string): CounterValue | null {
    const value = /^([+-])?\s*\{([^{}]+)\}\s*(?:\*\s*([+-]?\d+(?:\.\d+)?))?$/.exec(text.trim())

    if (value === null) {
        return null
    }
    const factor = (value[1] === '-' ? -1 : 1) * (value[3] === undefined ? 1 : Number(value[3]))

    return Number.isFinite(factor) ? { counter: required(value[2]).trim(), factor } : null
}

/**
 * `Trust 2`, `Trust -1` → name and amount. `Trust` alone adds 1. `Money -{Bet}` adds another
 * counter's value. Null without a name.
 */
export function readAddition(text: string): { name: string; amount: number; from?: CounterValue } | null {
    const withValue = /^(.*\S)\s+([+-]?\s*\{[^{}]+\}(?:\s*\*\s*[+-]?\d+(?:\.\d+)?)?)$/.exec(text.trim())
    const from = withValue === null ? null : readCounterValue(required(withValue[2]))

    if (withValue !== null && from !== null) {
        return { name: required(withValue[1]).trim(), amount: 0, from }
    }
    const withAmount = /^(.*\S)\s+([+-]?\d+(?:\.\d+)?)$/.exec(text.trim())
    const amount = withAmount === null ? 1 : readAmount(required(withAmount[2]))
    const name = withAmount === null ? text.trim() : required(withAmount[1])

    return name === '' || amount === null ? null : { name, amount }
}

/** A number, or a counter in braces, `{Money}`: what an asked number or a gauge is bounded by. Null when it is neither. */
function boundWritten(written: string): AskBound | null {
    if (written.startsWith('{')) {
        return { type: 'counter', counter: written.slice(1, -1).trim() }
    }
    const amount = readAmount(written)

    return amount === null ? null : { type: 'amount', amount }
}

/**
 * `Bet = 10, from 1 to {Money}` → the counter, the number proposed with the decimals it is written with,
 * and the two bounds, each a number or a `{Counter}`. Either bound may be left out, or both. `Bet as Mise = 10`
 * gives the field the name players read, `shownAs`, unless `isWholeName` knows `Bet as Mise` as a counter. Null for
 * anything else.
 */
export function readAskNumber(
    text: string,
    isWholeName: (name: string) => boolean = () => false,
): { counter: string; shownAs?: string; defaultAmount: number; decimals: number; minimum: AskBound | null; maximum: AskBound | null } | null {
    const bound = String.raw`([+-]?\d+(?:\.\d+)?|\{[^{}]+\})`
    const pattern = new RegExp(String.raw`^(.+?)\s*=\s*([+-]?\d+(?:\.\d+)?)\s*(?:,\s*(?:from\s+${bound})?\s*(?:to\s+${bound})?)?$`, 'i')
    const parts = pattern.exec(text.trim())

    if (parts === null || required(parts[1]).trim() === '' || (text.includes(',') && parts[3] === undefined && parts[4] === undefined)) {
        return null
    }
    const readBound = (written: string | undefined): AskBound | null | undefined =>
        written === undefined ? null : (boundWritten(written) ?? undefined)
    const defaultAmount = readAmount(required(parts[2]))
    const minimum = readBound(parts[3])
    const maximum = readBound(parts[4])

    if (defaultAmount === null || minimum === undefined || maximum === undefined) {
        return null
    }
    const { name, shownAs } = readAskedName(required(parts[1]), isWholeName)

    return { counter: name, ...(shownAs === undefined ? {} : { shownAs }), defaultAmount, decimals: decimalsWritten(required(parts[2])), minimum, maximum }
}

/** `on the party` after a gauge's looks: the bar belongs to the whole party, shown in the party check. */
const ON_THE_PARTY = /^the\s+party$/i

/** A gauge as written, or what is wrong with it: the maximum, a word not understood, or anything else. */
export type GaugeReading =
    | { gauge: Omit<GaugeNode, 'type' | 'sourceLine'> }
    | { problem: 'gaugeMaximum' | 'gaugeWord' | 'invalidGauge'; subject: string }

/**
 * `HP / {MaxHP} top right red numbers = {Name}`: a counter shown as a bar, out of a number or of what
 * another counter holds, in a corner of the stage (top left unless told), on a party card (`on Bryn`,
 * after the other words) or in the party check (`on the party`), in a colour of its own or in those of health, with its numbers or not, named
 * by the label after `=` or by the counter's own name. `HP none` takes the counter's bar away, `none`
 * every bar.
 */
export function readGauge(text: string): GaugeReading {
    const trimmed = text.trim()

    if (/^none$/i.test(trimmed)) {
        return { gauge: { counter: null, shown: null } }
    }
    const hidden = trimmed.includes('=') || trimmed.includes('/') ? null : /^(.+?)\s+none$/i.exec(trimmed)

    if (hidden !== null) {
        return { gauge: { counter: required(hidden[1]).trim(), shown: null } }
    }
    const equalsIndex = trimmed.indexOf('=')
    const label = equalsIndex === -1 ? null : trimmed.slice(equalsIndex + 1).trim()
    const written = equalsIndex === -1 ? trimmed : trimmed.slice(0, equalsIndex).trim()

    if (label === '' || written === '') {
        return { problem: 'invalidGauge', subject: text.trim() }
    }
    const slashIndex = written.indexOf('/')
    const counter = slashIndex === -1 ? required(written.split(/\s+/)[0]) : written.slice(0, slashIndex).trim()
    const parts = /^(\{[^{}]+\}|\d+(?:\.\d+)?)(?:\s+(.*))?$/.exec(slashIndex === -1 ? '' : written.slice(slashIndex + 1).trim())

    if (counter === '') {
        return { problem: 'invalidGauge', subject: text.trim() }
    }
    const maximum = parts === null ? null : boundWritten(required(parts[1]))

    if (parts === null || maximum === null || (maximum.type === 'amount' && maximum.amount <= 0)) {
        return { problem: 'gaugeMaximum', subject: counter }
    }
    const onCharacter = /^(.*?)(?:^|\s+)on\s+(.+)$/i.exec(parts[2] ?? '')
    const looks = readGaugeLooks(onCharacter === null ? parts[2] ?? '' : required(onCharacter[1]))

    if ('unknownWord' in looks) {
        return { problem: 'gaugeWord', subject: looks.unknownWord }
    }
    const { place, color, numbers } = looks
    const onWhom = onCharacter === null ? null : required(onCharacter[2]).trim()
    const on = onWhom === null ? {} : ON_THE_PARTY.test(onWhom) ? { onParty: true as const } : { on: onWhom }

    return { gauge: { counter, shown: { maximum, place, color, numbers, label, ...on } } }
}

/**
 * The words after a gauge's maximum, `top right red numbers`: its corner (top left unless told), its
 * colour, whether its numbers show. Each may be written once, in any order; `unknownWord` is the first
 * word that is none of these.
 */
function readGaugeLooks(written: string): { place: GaugePlace; color: GaugeColor | null; numbers: boolean } | { unknownWord: string } {
    let vertical: 'top' | 'bottom' | null = null
    let horizontal: 'left' | 'right' | null = null
    let color: GaugeColor | null = null
    let numbers = false

    for (const word of written.split(/\s+/).filter(candidate => candidate !== '')) {
        const lowerCaseWord = word.toLowerCase()

        if ((lowerCaseWord === 'top' || lowerCaseWord === 'bottom') && vertical === null) {
            vertical = lowerCaseWord
        } else if ((lowerCaseWord === 'left' || lowerCaseWord === 'right') && horizontal === null) {
            horizontal = lowerCaseWord
        } else if (isOneOf(GAUGE_COLORS, lowerCaseWord) && color === null) {
            color = lowerCaseWord
        } else if (lowerCaseWord === 'numbers' && !numbers) {
            numbers = true
        } else {
            return { unknownWord: word }
        }
    }
    const [defaultVertical, defaultHorizontal] = DEFAULT_GAUGE_PLACE.split(' ')
    const place = `${vertical ?? required(defaultVertical)} ${horizontal ?? required(defaultHorizontal)}` as GaugePlace

    return { place, color, numbers }
}

/**
 * `, buttons stay` at the end of a choice: its buttons stay on screen while the staging after a pick plays. The
 * comma may reach here as a space, as the tag's words are joined.
 */
const BUTTONS_STAY = /(?:,\s*|\s+)buttons\s+stay\s*$/i

/**
 * `as a street of shopfront` after a choice's decision: the options shown one at a time as the buildings of a street,
 * each the picture of `shopfront` named like its value. The picture's name may be missing, which the import reports.
 */
const AS_A_STREET = /\s+as\s+a\s+street(?:\s+of\s+(.*\S))?\s*$/i

/** `on foes` or `on party` after a choice's decision: the options picked on the cards of that row. */
const ON_CARDS = /\s+on\s+(foes|party)\s*$/i

/** A choice's heading as written: its decision, time, layout and how its buttons show. */
export interface ChoiceHeading {
    decision: string
    timeLimitMs: number | null
    below: boolean
    buttonsStay?: true
    /** `as a street of shopfront`: the name of the buildings' pictures, empty when the heading gives none. */
    street?: string
    /** `on foes`, `on party`: the row of cards the options are picked on. */
    onCards?: CardRow
}

/**
 * `Answer 10s below` → the decision, the time to pick in milliseconds, and whether the options sit
 * side by side along the bottom of the stage. Without `below`, they sit in a column over its middle.
 * The time and `below` may come in either order, and each may be left out. A decision whose own name
 * ends in `below`, as `isDecision` knows it, keeps that word in its name. `as a street of shopfront` or `on foes` follows
 * them, and `, buttons stay` comes last.
 */
export function readChoiceHeading(
    written: string,
    isDecision: (name: string) => boolean = () => false,
): ChoiceHeading {
    const buttonsStay = BUTTONS_STAY.exec(written)
    const withoutButtons = buttonsStay === null ? written : written.slice(0, buttonsStay.index)
    const onCards = ON_CARDS.exec(withoutButtons)
    const withoutCards = onCards === null ? withoutButtons : withoutButtons.slice(0, onCards.index)
    const street = AS_A_STREET.exec(withoutCards)

    return {
        ...readDecisionAndLayout(street === null ? withoutCards : withoutCards.slice(0, street.index), isDecision),
        ...(buttonsStay === null ? {} : { buttonsStay: true as const }),
        ...(street === null ? {} : { street: street[1]?.trim() ?? '' }),
        ...(onCards === null ? {} : { onCards: (onCards[1] ?? '').toLowerCase() === 'party' ? 'party' as const : 'foes' as const }),
    }
}

/** The decision, the time and `below` of a choice's heading, `, buttons stay` taken off. */
function readDecisionAndLayout(
    text: string,
    isDecision: (name: string) => boolean,
): { decision: string; timeLimitMs: number | null; below: boolean } {
    const withoutBelow = (written: string) => /^(.*\S)\s+below$/i.exec(written)?.[1] ?? null
    const withoutTime = (written: string) => {
        const timed = /^(.*\S)\s+(\d+(?:\.\d+)?)\s*s$/i.exec(written)
        const seconds = timed === null ? 0 : Number(timed[2])

        return timed === null || seconds <= 0 || seconds > 600 ? null : { rest: required(timed[1]), timeLimitMs: Math.round(seconds * 1000) }
    }
    const trimmed = text.trim()
    const belowLast = withoutBelow(trimmed)
    const timed = withoutTime(belowLast ?? trimmed)
    const name = timed?.rest ?? belowLast ?? trimmed
    const belowFirst = belowLast === null && timed !== null ? withoutBelow(name) : null
    const decision = belowFirst ?? name
    const below = belowLast !== null || belowFirst !== null
    // `[choice: Look below]` for a decision named so: a `below` right after the name is the name's, not the layout's.
    const wholeName = timed === null ? trimmed : belowFirst !== null ? name : null

    if (below && wholeName !== null && isDecision(wholeName)) {
        return { decision: wholeName, timeLimitMs: timed?.timeLimitMs ?? null, below: false }
    }
    return { decision, timeLimitMs: timed?.timeLimitMs ?? null, below }
}

/**
 * `Vault door = swordfish | sword fish`, `, exact` at the end → the decision, the answers taken as right
 * as written, and whether they must match exactly. `Riddle as Énigme = …` gives the field the name players read,
 * `shownAs`, unless `isWholeName` knows `Riddle as Énigme` as a decision. Null when no decision is named; the answers
 * may be none.
 */
export function readAskCode(
    written: string,
    isWholeName: (name: string) => boolean = () => false,
): { decision: string; shownAs?: string; answers: string[]; exact: boolean } | null {
    const exactEnd = /,\s*exact\s*$/i.exec(written)
    const asked = exactEnd === null ? written : written.slice(0, exactEnd.index)
    const equalsIndex = asked.indexOf('=')
    const { name: decision, shownAs } = readAskedName(equalsIndex === -1 ? asked : asked.slice(0, equalsIndex), isWholeName)
    const answers = equalsIndex === -1 ? [] : asked.slice(equalsIndex + 1).split('|').map(answer => answer.trim()).filter(answer => answer !== '')

    return decision === '' ? null : { decision, ...(shownAs === undefined ? {} : { shownAs }), answers, exact: exactEnd !== null }
}

/** `Clues = Letter` → decision and value. Null when either is missing. */
export function readAssignment(text: string): { name: string; value: string } | null {
    const equalsIndex = text.indexOf('=')

    if (equalsIndex === -1) {
        return null
    }
    const name = text.slice(0, equalsIndex).trim()
    const value = text.slice(equalsIndex + 1).trim()

    return name === '' || value === '' ? null : { name, value }
}

/**
 * `Answer is not B and Mood is Happy or Mood is Sad`: `and` binds tighter than `or`, as in speech.
 * There are no parentheses. Besides `X is Y`, a part may be:
 * - `[not] remembered X`;
 * - `[not] seen ending X`;
 * - `no foes are left`, or `foes are left`: whether the foes' row holds no card;
 * - a counter compared with a number, as in `Trust >= 3`.
 *
 * Returns an invalid condition when a part is none of these.
 */
export function readCondition(text: string): Condition {
    const alternatives: Condition[] = []

    for (const alternativeText of text.split(/\s+or\s+/i)) {
        const requirements: Condition[] = []

        for (const requirementText of alternativeText.split(/\s+and\s+/i)) {
            const comparison = readComparison(requirementText)

            if (comparison === null) {
                return { type: 'invalid', text }
            }
            requirements.push(comparison)
        }
        alternatives.push(requirements.length === 1 ? required(requirements[0]) : { type: 'and', conditions: requirements })
    }
    return alternatives.length === 1 ? required(alternatives[0]) : { type: 'or', conditions: alternatives }
}

function readComparison(text: string): Condition | null {
    const foesLeft = /^(no\s+)?foes\s+are\s+left$/i.exec(text.trim())

    if (foesLeft !== null) {
        return { type: 'noFoes', negated: foesLeft[1] === undefined }
    }
    const flag = /^(not\s+)?(remembered|seen\s+ending)\s+(.+)$/i.exec(text.trim())

    if (flag !== null) {
        const name = (flag[3] ?? '').trim()
        const negated = flag[1] !== undefined

        return /^remembered$/i.test(flag[2] ?? '')
            ? { type: 'remembered', memory: name, negated }
            : { type: 'endingSeen', ending: name, negated }
    }
    const versus = /^(.+?)\s*(<=|>=|<|>)\s*\{([^{}]+)\}$/.exec(text.trim())

    if (versus !== null) {
        return {
            type: 'compare',
            counter: required(versus[1]).trim(),
            operator: versus[2] as '<' | '<=' | '>' | '>=',
            amount: 0,
            other: required(versus[3]).trim(),
        }
    }
    const counter = /^(.+?)\s*(<=|>=|<|>)\s*([+-]?\d+(?:\.\d+)?)$/.exec(text.trim())

    if (counter !== null) {
        const amount = readAmount(required(counter[3]))

        return amount === null
            ? null
            : { type: 'compare', counter: required(counter[1]).trim(), operator: counter[2] as '<' | '<=' | '>' | '>=', amount }
    }
    const comparison = /^(.+?)\s+is\s+(not\s+)?(.+)$/i.exec(text.trim())

    if (comparison === null) {
        return null
    }
    return { type: 'is', decision: comparison[1] ?? '', value: (comparison[3] ?? '').trim(), negated: comparison[2] !== undefined }
}
