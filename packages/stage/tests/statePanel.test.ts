import { afterEach, describe, expect, it } from 'vitest'
import { countingEnvironment, createProject, type HeldChange, type PlayableStory, type PlayerSnapshot, type ProjectDocument } from '@cyberdeck/core'
import { listText } from '../src/i18n/listText'
import { messagesIn } from '../src/i18n/messages'
import { useJournalPanel } from '../src/player/useJournalPanel'
import { useStatePanel } from '../src/player/useStatePanel'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

const CLUES = { id: 'clues', name: 'Clues', multiple: true, values: [{ id: 'key', name: 'Key' }, { id: 'map', name: 'Map' }] }
const MOOD = { id: 'mood', name: 'Mood', multiple: false, values: [{ id: 'calm', name: 'Calm' }] }
const MONEY = { id: 'money', name: 'Money', initial: 500, decimals: 2 }
const HOUR = { id: 'hour', name: 'Hour', initial: 0, clock: 'hour' }

function storyWith(fields: Partial<ProjectDocument>): PlayableStory {
    const project = { ...createProject({ name: 'Test', locale: 'en' }, countingEnvironment()), ...fields }

    return { project, chapters: [], assetUrls: new Map() }
}

const STORY = storyWith({
    decisions: [CLUES, MOOD],
    counters: [MONEY, HOUR],
    askedNames: [{ id: 'hero', name: 'Hero', defaultName: 'Sam' }, { id: 'pet', name: 'Pet', defaultName: '' }],
    memories: [{ id: 'met', name: 'Met the cat' }, { id: 'lost', name: 'Lost the key' }],
    endings: [{ id: 'home', name: 'Home' }, { id: 'sea', name: 'The sea' }],
} as unknown as Partial<ProjectDocument>)

function snapshotOf(fields: Partial<PlayerSnapshot> = {}): PlayerSnapshot {
    return { decisions: {}, counters: {}, names: {}, ...fields } as unknown as PlayerSnapshot
}

function panelOver(snapshot: PlayerSnapshot, memoryIds: readonly string[] = [], endingIds: readonly string[] = []) {
    const changes: HeldChange[] = []
    const closed: string[] = []
    const panel = inScope(() => useStatePanel({
        story: () => STORY,
        snapshot: () => snapshot,
        memoryIds: () => memoryIds,
        endingIds: () => endingIds,
        change: change => changes.push(change),
        close: () => closed.push('close'),
        messages: () => messagesIn('en').player,
        list: names => listText(names, 'en'),
    }))

    return { panel, changes, closed }
}

describe('the state panel\'s rows', () => {
    it('write each decision\'s values, or none', () => {
        const { panel } = panelOver(snapshotOf({ decisions: { clues: ['key', 'map'] } }))

        expect(panel.decisionRows.value.map(row => [row.shown, row.isNone, row.valueIds, row.chosenValueId])).toEqual([
            ['Key, Map', false, ['key', 'map'], 'key'],
            ['none', true, [], ''],
        ])
    })

    it('write each counter\'s number, typed into by hand unless the clock gives it', () => {
        const { panel } = panelOver(snapshotOf({ counters: { money: 1250 } }))

        expect(panel.counterRows.value.map(row => [row.counter.id, row.shown, row.isTyped, row.isRefused])).toEqual([
            ['money', '12.50', true, false],
            ['hour', '0', false, false],
        ])
    })

    it('write the names given, or that one is not given yet with its default', () => {
        const { panel } = panelOver(snapshotOf({ names: { pet: 'Rex' } }))

        expect(panel.nameRows.value.map(row => [row.given, row.shown, row.isNone])).toEqual([
            ['', 'not given yet (Sam)', true],
            ['Rex', 'Rex', false],
        ])
    })

    it('list the memories held and the endings seen, or none', () => {
        const { panel } = panelOver(snapshotOf(), ['met', 'lost'], [])

        expect(panel.memoryEntries.value).toEqual([
            { id: 'met', name: 'Met the cat', isHeld: true },
            { id: 'lost', name: 'Lost the key', isHeld: true },
        ])
        expect(panel.memoriesHeld.value).toEqual({ shown: 'Met the cat and Lost the key', isNone: false })
        expect(panel.endingsSeen.value).toEqual({ shown: 'none', isNone: true })
    })
})

describe('changes made in the state panel', () => {
    it('change a counter once its number typed reads, marking it refused until then', () => {
        const { panel, changes } = panelOver(snapshotOf())

        panel.changeCounter(MONEY, 'lots')
        expect(panel.counterRows.value[0]?.isRefused).toBe(true)
        expect(changes).toEqual([])
        panel.changeCounter(MONEY, '3.25')
        expect(panel.counterRows.value[0]?.isRefused).toBe(false)
        expect(changes).toEqual([{ type: 'counter', counterId: 'money', units: 325 }])
    })

    it('set a one-value decision from its list, the empty entry holding nothing', () => {
        const { panel, changes } = panelOver(snapshotOf())

        panel.chooseValue(MOOD, 'calm')
        panel.chooseValue(MOOD, '')
        expect(changes).toEqual([
            { type: 'decision', decisionId: 'mood', valueIds: ['calm'] },
            { type: 'decision', decisionId: 'mood', valueIds: [] },
        ])
    })

    it('hold or let go of one value of a decision holding several', () => {
        const { panel, changes } = panelOver(snapshotOf({ decisions: { clues: ['key'] } }))
        const row = panel.decisionRows.value[0]

        if (row === undefined) {
            throw new Error('No decision row')
        }
        panel.toggleValue(row, 'map', true)
        panel.toggleValue(row, 'key', false)
        expect(changes).toEqual([
            { type: 'decision', decisionId: 'clues', valueIds: ['key', 'map'] },
            { type: 'decision', decisionId: 'clues', valueIds: [] },
        ])
    })

    it('give a name, hold a memory and mark an ending as seen, or let them go', () => {
        const { panel, changes } = panelOver(snapshotOf())
        const hero = STORY.project.askedNames[0]

        if (hero === undefined) {
            throw new Error('No name asked')
        }
        panel.changeName(hero, 'Kim')
        panel.toggleMemory('met', true)
        panel.toggleEnding('sea', false)
        expect(changes).toEqual([
            { type: 'name', askedNameId: 'hero', name: 'Kim' },
            { type: 'memory', memoryId: 'met', isHeld: true },
            { type: 'ending', endingId: 'sea', isHeld: false },
        ])
    })
})

describe('the walk in the state panel', () => {
    const dungeon = { id: 'cellar', name: 'Cellar', decisionId: 'cellar', rows: ['#####', '#S.+#', '#####'], marks: [] }
    const walking = snapshotOf({
        step: { type: 'walk', walk: { id: 'walk', type: 'walk', dungeonId: 'cellar' }, dungeon, marksOffered: [] },
        dungeons: { cellar: { square: { column: 2, row: 2 }, facing: 'east', seen: '' } },
    } as unknown as Partial<PlayerSnapshot>)

    it('shows where the party stands only during a walk', () => {
        expect(panelOver(walking).panel.walkRow.value).toEqual({ dungeonName: 'Cellar', square: '2,2', facing: 'east', isRefused: false })
        expect(panelOver(snapshotOf({ step: { type: 'end' } } as unknown as Partial<PlayerSnapshot>)).panel.walkRow.value).toBeNull()
    })

    it('moves the party to a floor square typed, refusing rock, doors and words, and turns it', () => {
        const { panel, changes } = panelOver(walking)

        panel.placeParty(' 3, 2 ')
        panel.placeParty('4,2')
        expect(panel.walkRow.value?.isRefused).toBe(true)
        panel.placeParty('north')
        panel.placeParty('1,1')
        panel.turnParty('south')
        expect(changes).toEqual([
            { type: 'party', square: { column: 3, row: 2 } },
            { type: 'party', facing: 'south' },
        ])
    })
})

describe('keys pressed in the state panel', () => {
    it('close the panel on Escape, kept from the story', () => {
        const { panel, closed } = panelOver(snapshotOf())

        expect(panel.pressKey({ code: 'Escape', isInField: true })).toBe('kept')
        expect(closed).toEqual(['close'])
    })

    it('keep the keys of a field and the scrolling keys for the panel, and leave the others to the story', () => {
        const { panel, closed } = panelOver(snapshotOf())

        expect(panel.pressKey({ code: 'Space', isInField: true })).toBe('contained')
        expect(panel.pressKey({ code: 'PageDown', isInField: false })).toBe('contained')
        expect(panel.pressKey({ code: 'Space', isInField: false })).toBe('unused')
        expect(closed).toEqual([])
    })
})

describe('the journal', () => {
    function journalOver(story: PlayableStory, snapshot: PlayerSnapshot, endingIds: readonly string[] = []) {
        return inScope(() => useJournalPanel({
            story: () => story,
            snapshot: () => snapshot,
            endingIds: () => endingIds,
            messages: () => messagesIn('en').story,
        }))
    }

    it('is empty while the author shows nothing', () => {
        const journal = journalOver(STORY, snapshotOf({ decisions: { clues: ['key'] } }))

        expect(journal.isEmpty.value).toBe(true)
        expect(journal.endingsHeading.value).toBeNull()
    })

    it('shows the entries and endings the author chose, the endings counted in their heading', () => {
        const story = storyWith({ ...STORY.project, shown: { always: ['clues'], afterAnEnding: [], endings: 'always' } })
        const journal = journalOver(story, snapshotOf({ decisions: { clues: ['map'] } }), ['sea'])

        expect(journal.isEmpty.value).toBe(false)
        expect(journal.journal.value.entries).toEqual([{ id: 'clues', name: 'Clues', kind: 'decision', items: ['Map'] }])
        expect(journal.endingsHeading.value).toBe('Endings reached: 1 of 2')
    })

    it('keeps the scrolling keys for its entries, scrolling them, and leaves the others to the story', () => {
        const journal = journalOver(STORY, snapshotOf({}))

        expect(journal.pressKey('ArrowDown')).toBe('contained')
        expect(journal.pressKey('Escape')).toBe('unused')
    })
})
