import { describe, expect, it } from 'vitest'
import { LOCALES } from '../src/i18n/locale'
import { messagesIn, type Messages } from '../src/i18n/messages'

/** Stands for a value while a cut message is worded. */
const marker = (name: string) => `\u0001${name}\u0001`

/** How many times a message, worded in a language with a marker for each of its values, holds each marker. */
function cutAround<Name extends string>(message: (text: Messages) => (values: Readonly<Record<Name, string>>) => string, names: readonly Name[]) {
    return (text: Messages): number[] => {
        const worded = message(text)(Object.fromEntries(names.map(name => [name, marker(name)])) as Record<Name, string>)

        return names.map(name => worded.split(marker(name)).length - 1)
    }
}

/** Every message a view cuts with `styledMessage` or `aroundValue`, by key, around the values it cuts it at. */
const cutMessages: Readonly<Record<string, (text: Messages) => number[]>> = {
    'about.license': cutAround(text => text.about.license, ['license']),
}

describe.each(LOCALES)('the messages cut around their values, in %s', (locale) => {
    it.each(Object.entries(cutMessages))('word each value of %s exactly once, so no part of the message is lost', (_key, timesWorded) => {
        const times = timesWorded(messagesIn(locale))

        expect(times).toEqual(times.map(() => 1))
    })
})
