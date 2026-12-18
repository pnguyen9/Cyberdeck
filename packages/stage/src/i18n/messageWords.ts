/**
 * Words picked from the compiled messages by code: a word of a group keyed by codes, and a message cut around its
 * values, so a template can show each value in an element of its own while each language keeps its word order.
 */

/**
 * The words `record` holds for `key`, read as its own property so no key can reach the prototype: for codes not
 * narrowed to the key union, such as a string read from a file. Code and templates holding a key of the group's typed
 * union index the group directly.
 */
export function wordsFor<Key extends string>(record: Readonly<Record<Key, string>>, key: Key): string {
    return Object.hasOwn(record, key) ? record[key] : key
}

/** The element one value of a cut message is shown in. */
export type ValueLook = 'code'

/** A value's words and how they are shown. */
export interface StyledValue {
    readonly words: string
    readonly look: ValueLook
}

export const code = (words: string): StyledValue => ({ words, look: 'code' })

/** One value of a styled message, with the message's words just before it. */
export interface StyledRun {
    readonly before: string
    readonly value: string
    readonly look: ValueLook
}

/** A message's words around its values, in the order the message places them, each value with its look. */
export interface StyledMessageParts {
    readonly runs: readonly StyledRun[]
    readonly after: string
}

/** Stands for a value while `styledMessage` words the message; no message or value holds this character. */
const valueMarker = '\u0000'

/**
 * Cuts `message`, worded with `values`, around each of them and keeps each value's look, in the order the language
 * places them. The message must hold each value exactly once, which the cut-messages test of each package checks for
 * every message it cuts.
 */
export function styledMessage<Name extends string>(
    message: (values: Readonly<Record<Name, string>>) => string,
    values: Readonly<Record<Name, StyledValue>>,
): StyledMessageParts {
    const names = Object.keys(values) as Name[]
    const markers = Object.fromEntries(names.map((name, nameIndex) => [name, `${valueMarker}${String(nameIndex)}${valueMarker}`]))
    // The cuts alternate between the message's words and the index of the value that follows them.
    const cuts = message(markers as Record<Name, string>).split(valueMarker)
    const runs: StyledRun[] = []

    for (let cutIndex = 1; cutIndex < cuts.length; cutIndex += 2) {
        const name = names.at(Number(cuts.at(cutIndex)))
        const value = name === undefined ? undefined : values[name]

        runs.push({ before: cuts.at(cutIndex - 1) ?? '', value: value?.words ?? '', look: value?.look ?? 'code' })
    }
    return { runs, after: cuts.at(-1) ?? '' }
}

/** The words of a message before and after its one value. */
export interface AroundValue {
    readonly before: string
    readonly after: string
}

/**
 * Cuts `message` around its one value `name`, for a view that shows the value in an element `StyledMessage` does not
 * draw, such as a link. The cut-messages test of each package checks the message holds the value exactly once.
 */
export function aroundValue<Name extends string>(message: (values: Readonly<Record<Name, string>>) => string, name: Name): AroundValue {
    const parts = styledMessage(message, { [name]: code('') } as Record<Name, StyledValue>)

    return { before: parts.runs.at(0)?.before ?? '', after: parts.after }
}
