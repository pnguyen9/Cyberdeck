import type { Locale } from '@cyberdeck/stage'
import { cutAround } from '@cyberdeck/stage/testing'
import { describe, expect, it } from 'vitest'
import { datajackLanguages, messagesIn, type Messages } from '../../src/i18n/messages'

/** Every message a view cuts with `styledMessage`, by key, around the values it cuts it at. */
const cutMessages: Readonly<Record<string, (text: Messages) => number[]>> = {
    'library.dropHint': cutAround(text => text.library.dropHint, ['game', 'save']),
    'library.noGames': cutAround(text => text.library.noGames, ['extension']),
}

describe.each(Object.keys(datajackLanguages) as Locale[])('the messages cut around their values, in %s', (locale) => {
    it.each(Object.entries(cutMessages))('word each value of %s exactly once, so no part of the message is lost', (_key, timesWorded) => {
        const times = timesWorded(messagesIn(locale))

        expect(times).toEqual(times.map(() => 1))
    })
})
