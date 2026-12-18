import type { Locale } from '@cyberdeck/stage'
import { describe, expect, it } from 'vitest'
import { cyberdeckLanguages, messagesIn, type Messages } from '../../src/i18n/messages'

/** Stands for a value while a cut message is worded. */
const marker = (name: string) => `\u0001${name}\u0001`

/** How many times a message, worded in a language with a marker for each of its values, holds each marker. */
function cutAround<Name extends string>(message: (text: Messages) => (values: Readonly<Record<Name, string>>) => string, names: readonly Name[]) {
    return (text: Messages): number[] => {
        const worded = message(text)(Object.fromEntries(names.map(name => [name, marker(name)])) as Record<Name, string>)

        return names.map(name => worded.split(marker(name)).length - 1)
    }
}

/** Every message a view cuts with `styledMessage`, by key, around the values it cuts it at. */
const cutMessages: Readonly<Record<string, (text: Messages) => number[]>> = {
    'cast.dropHelp': cutAround(text => text.cast.dropHelp, ['files', 'captions', 'fonts']),
    'definitions.cssHelp': cutAround(text => text.definitions.cssHelp, ['className', 'tag', 'exampleClass']),
    'definitions.titleCardsHelp': cutAround(
        text => text.definitions.titleCardsHelp,
        ['chapterTitle', 'ending', 'example', 'chapterTitleClass', 'endingClass'],
    ),
    'projects.folder': cutAround(text => text.projects.folder, ['folder']),
    'storyLevel.noChapters': cutAround(text => text.storyLevel.noChapters, ['importText']),
    'storyLevel.scenesIntro': cutAround(text => text.storyLevel.scenesIntro, ['tag']),
}

describe.each(Object.keys(cyberdeckLanguages) as Locale[])('the messages cut around their values, in %s', (locale) => {
    it.each(Object.entries(cutMessages))('word each value of %s exactly once, so no part of the message is lost', (_key, timesWorded) => {
        const times = timesWorded(messagesIn(locale))

        expect(times).toEqual(times.map(() => 1))
    })
})
