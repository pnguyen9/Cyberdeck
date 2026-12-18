/** Stands for a value while a cut message is worded. */
const marker = (name: string) => `\u0001${name}\u0001`

/**
 * How many times a message, worded in a language with a marker for each of its values, holds each marker: the
 * cut-messages test of each package expects each value exactly once, so no part of a message cut around its values
 * is lost.
 */
export function cutAround<Text, Name extends string>(message: (text: Text) => (values: Readonly<Record<Name, string>>) => string, names: readonly Name[]) {
    return (text: Text): number[] => {
        const worded = message(text)(Object.fromEntries(names.map(name => [name, marker(name)])) as Record<Name, string>)

        return names.map(name => worded.split(marker(name)).length - 1)
    }
}
