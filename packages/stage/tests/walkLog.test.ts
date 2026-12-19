import { describe, expect, it } from 'vitest'
import { createProject, countingEnvironment, type BacklogEntry, type StoredDungeon } from '@cyberdeck/core'
import { messagesIn } from '../src/i18n/messages'
import { walkLogText } from '../src/player/walkLog'

const DUNGEON: StoredDungeon = {
    id: 'cellar',
    name: 'Cellar',
    decisionId: 'cellar-way',
    rows: ['#S.D#'],
    marks: [{ letter: 'D', wayOutValueId: 'drain' }],
}

describe('a walk in the log', () => {
    const project = {
        ...createProject({ name: 'Test', locale: 'en' }, countingEnvironment()),
        decisions: [{ id: 'cellar-way', name: 'Cellar', values: [{ id: 'drain', name: 'Drain' }], multiple: false }],
    }
    const entry = (event: 'enter' | 'mark' | 'leave'): Extract<BacklogEntry, { type: 'walk' }> =>
        ({ type: 'walk', event, dungeon: DUNGEON, square: { column: 4, row: 1 }, facing: 'east', mark: DUNGEON.marks[0] ?? null, stopIndex: 0 })

    it('says the party came in, arrived on a mark, or left by a way out, in each language', () => {
        const english = messagesIn('en').player
        const french = messagesIn('fr').player

        expect((['enter', 'mark', 'leave'] as const).map(event => walkLogText(entry(event), project, english)))
            .toEqual(['Into Cellar', 'At 4,1, facing east', 'Out by Drain'])
        expect(walkLogText(entry('mark'), project, french)).toBe('En 4,1, face à l’est')
    })
})
