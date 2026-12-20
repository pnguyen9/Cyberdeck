import type { Locale } from '@cyberdeck/stage'
import { cutAround } from '@cyberdeck/stage/testing'
import { describe, expect, it } from 'vitest'
import { cyberdeckLanguages, messagesIn, type Messages } from '../../src/i18n/messages'

/** Every message a view cuts with `styledMessage`, by key, around the values it cuts it at. */
const cutMessages: Readonly<Record<string, (text: Messages) => number[]>> = {
    'cast.dropHelp': cutAround(text => text.cast.dropHelp, ['files', 'captions', 'fonts']),
    'definitions.cssHelp': cutAround(text => text.definitions.cssHelp, ['className', 'tag', 'exampleClass']),
    'definitions.titleCardsHelp': cutAround(
        text => text.definitions.titleCardsHelp,
        ['chapterTitle', 'ending', 'example', 'chapterTitleClass', 'endingClass'],
    ),
    'index.foeStatsIntro': cutAround(text => text.index.foeStatsIntro, ['example']),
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
