import { writtenAmount } from './counterNumbers'
import { placeholderName, readAgreement } from './grammaticalGender'
import { normalizeName } from './names'
import type { ProjectDocument, StoredNode, StoredPage } from './storyFormat'
import { textsShownBy } from './storyNodes'

/** Names given by players are cut to this many characters, so that pages written with them still fit. */
export const MAXIMUM_ASKED_NAME_LENGTH = 12

/** The digits a counter is measured as, for one without decimals, and for the whole part of one with some. */
export interface CounterRoom {
    plain: string
    beforeDecimals: string
}

/**
 * What most stories count. A page showing a longer number may take one more line, which the text box grows to hold;
 * room kept for one everywhere would cut pages that fit.
 */
const COUNTER_ROOM: CounterRoom = { plain: '0000', beforeDecimals: '0,000' }

/** The room pages imported before Cyberdeck 3.18 were cut with: a stored page stays cut as it was until edited. */
export const COUNTER_ROOM_BEFORE_3_18: CounterRoom = { plain: '-0000000', beforeDecimals: '-0,000,000' }

/**
 * `{Hour}` in a text: where a value the story keeps goes. The value may be a name the player gave, a
 * counter or a decision. `{Aim: ébloui | éblouie}` writes instead the form agreeing with the gender of the decision's
 * value (`readAgreement`). `{{` writes a brace itself.
 */
const PLACEHOLDER = /\{\{|\{([^{}\n]+)\}/gu

/** Where each `{…}` of a text starts and ends, `{{` left out: a page never breaks inside one. */
export function placeholderSpans(text: string): { start: number; end: number }[] {
    return [...text.matchAll(PLACEHOLDER)].flatMap(match =>
        match[1] === undefined ? [] : [{ start: match.index, end: match.index + match[0].length }])
}

/** A name as `[ask: …]` takes it: a single word, so that `{Name}` reads at once. */
export function isAskableName(name: string): boolean {
    return /^[\p{L}\p{N}_-]+$/u.test(name)
}

/** The names a text shows with `{…}`, spaces around them left out, an agreement's name included. `{{` names nothing. */
export function placeholdersIn(text: string): string[] {
    return placeholdersAsWritten(text).map(placeholderName)
}

/** The `{…}` of a stored node's texts: a page's, its options', a grid's caption, a gauge's name. */
export function placeholdersOfStoredNode(node: StoredNode): string[] {
    const texts = node.type === 'grid' ? [node.caption ?? ''] : node.type === 'gauge' ? [node.shown?.label ?? ''] : textsShownBy(node)

    return texts.flatMap(placeholdersIn)
}

/** What each `{…}` of a text holds, spaces included. */
export function placeholdersAsWritten(text: string): string[] {
    return [...text.matchAll(PLACEHOLDER)].flatMap(match => match[1] === undefined ? [] : [match[1]])
}

/** The texts each value may show, by name normalised: pages are cut for the widest of them. */
export type PossibleValues = ReadonlyMap<string, readonly string[]>

/** What each value of the project may show: a counter's numbers, with room for `counterRoom`, a decision's values, a name given. */
export function possibleValues(project: ProjectDocument, counterRoom: CounterRoom = COUNTER_ROOM): Map<string, string[]> {
    const possible = new Map<string, string[]>()

    for (const counter of project.counters) {
        possible.set(normalizeName(counter.name), counterTexts(writtenAmount(counter.initial, counter), counter.decimals ?? 0, counterRoom))
    }

    for (const decision of project.decisions) {
        const names = decision.values.map(value => value.name)
        // The words a value reads as in any language: each language's pages are cut for them too.
        const words = decision.values.flatMap(value => Object.values(value.shownAs ?? {}))

        possible.set(normalizeName(decision.name), [...decision.multiple ? [names.join(', ')] : names, ...words])
    }

    for (const asked of project.askedNames) {
        possible.set(normalizeName(asked.name), [WIDEST_NAME])
    }
    return possible
}

/**
 * What a counter may show: its first number, or one as long as most stories count.
 * With decimals, it is written as languages write them, with a thousands separator.
 */
export function counterTexts(initial: string, decimals = 0, room: CounterRoom = COUNTER_ROOM): string[] {
    return [decimals === 0 ? room.plain : `${room.beforeDecimals}.${'0'.repeat(decimals)}`, initial]
}

/** Adds what a value may also show to `possible`, keeping what it had. */
export function addPossibleValue(possible: Map<string, string[]>, name: string, text: string) {
    const key = normalizeName(name)

    possible.set(key, [...possible.get(key) ?? [], text])
}

/** The widest name a player may give: a page showing a name is cut so that this one fits. */
export const WIDEST_NAME = 'M'.repeat(MAXIMUM_ASKED_NAME_LENGTH)

/** What a player typed, as the story keeps it: trimmed, cut to the longest name allowed. */
export function givenName(typed: string): string {
    return Array.from(typed.trim().replace(/\s+/g, ' ')).slice(0, MAXIMUM_ASKED_NAME_LENGTH).join('')
}

/**
 * What `{name}` shows, or undefined for a name the story does not know, which is left as written. Given the forms of an
 * agreement, `{name: ébloui | éblouie}`, the form agreeing with what the name holds.
 */
export type ValueOf = (name: string, forms?: readonly string[]) => string | undefined

/**
 * How a `{…}` is written again: given it as written and what it holds, `name` undefined for a `{{`, the text put in
 * its place.
 */
export type PlaceholderReplacement = (placeholder: string, name: string | undefined) => string

/** What a `{…}` shows: the value the story knows, else the placeholder as written; a brace for `{{`. */
const shownFor = (valueOf: ValueOf): PlaceholderReplacement => (placeholder, name) => {
    if (name === undefined) {
        return '{'
    }
    const agreement = readAgreement(name)

    return (agreement === null ? valueOf(name.trim()) : valueOf(agreement.name, agreement.forms)) ?? placeholder
}

/** The text with each `{…}` the story knows replaced by its value, and `{{` by a brace. */
export function withValues(text: string, valueOf: ValueOf): string {
    return withPlaceholders(text, shownFor(valueOf))
}

/** The text with each `{…}`, and each `{{`, written again by `replace`. */
export function withPlaceholders(text: string, replace: PlaceholderReplacement): string {
    return text.includes('{') ? text.replace(PLACEHOLDER, (placeholder, name: string | undefined) => replace(placeholder, name)) : text
}

/** The page as shown: its values in place, its styles and inline commands moved with the text. */
export function pageWithValues(page: StoredPage, valueOf: ValueOf): StoredPage {
    return pageWithPlaceholders(page, shownFor(valueOf))
}

/** The page with each `{…}`, and each `{{`, written again by `replace`, its styles and inline commands moved with the text. */
export function pageWithPlaceholders(page: StoredPage, replace: PlaceholderReplacement): StoredPage {
    if (!page.text.includes('{')) {
        return page
    }
    // Each replaced placeholder shifts what follows it by the difference in length.
    const shifts: { from: number; to: number; delta: number }[] = []
    let delta = 0
    const text = page.text.replace(PLACEHOLDER, (placeholder, name: string | undefined, offset: number) => {
        const shown = replace(placeholder, name)

        delta += shown.length - placeholder.length
        shifts.push({ from: offset, to: offset + placeholder.length, delta })
        return shown
    })

    if (shifts.length === 0) {
        return page
    }
    const moved = (offset: number) => {
        let shift = 0

        for (const placeholder of shifts) {
            if (offset >= placeholder.to) {
                shift = placeholder.delta
            } else if (offset > placeholder.from) {
                // Inside a placeholder: at the end of the value shown.
                return placeholder.to + placeholder.delta
            }
        }
        return offset + shift
    }

    return {
        ...page,
        text,
        inlineCommands: page.inlineCommands.map(command => ({ ...command, offset: moved(command.offset) })),
        ...(page.styles === undefined
            ? {}
            : { styles: page.styles.map(span => ({ ...span, start: moved(span.start), end: moved(span.end) })) }),
    }
}
