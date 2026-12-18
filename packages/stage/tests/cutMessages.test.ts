import { describe, expect, it } from 'vitest'
import { LOCALES } from '../src/i18n/locale'
import { messagesIn, type Messages } from '../src/i18n/messages'
import { cutAround } from './cutAround'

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
