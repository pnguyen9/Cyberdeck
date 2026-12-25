import { describe, expect, it } from 'vitest'
import type { IndexedName, NameKind, UseRole } from '../../src/project/nameUses'
import { nameWarnings } from '../../src/project/nameWarnings'
import { namedProject } from '../namedProject'
import { indexNames, storyFlow } from '../../src/project/nameIndex'
import { storyFromText } from '../runtime/storyFromText'

type UseWritten = [UseRole, (string | undefined)?, string?]

/** A name with uses written as `[role, valueId, nodeId]`, at node `node` unless said otherwise. */
function named(kind: NameKind, id: string, name: string, uses: UseWritten[]): IndexedName {
    return {
        kind,
        id,
        name,
        uses: uses.map(([role, valueId, nodeId]) => ({ role, documentId: 'chapter', nodeId: nodeId ?? 'node', ...(valueId === undefined ? {} : { valueId }) })),
    }
}

function warned(name: IndexedName, unreachableIds: readonly string[] = []): string[] {
    return nameWarnings([name], namedProject(), { unreachableIds: new Set(unreachableIds) })
        .map(warning => [warning.severity, warning.code, warning.valueName].filter(word => word !== undefined).join(' '))
}

describe('nameWarnings', () => {
    it('points out a decision declared and never used, tested and never given, or given and never tested', () => {
        expect(warned(named('decision', 'mood', 'Mood', [['declared']]))).toEqual(['notice declaredNeverUsed'])
        expect(warned(named('decision', 'mood', 'Mood', [['tested', 'calm']]))).toEqual(['warning testedNeverGiven'])
        expect(warned(named('decision', 'mood', 'Mood', [['chosen', 'calm']]))).toEqual(['notice givenNeverTested'])
        expect(warned(named('decision', 'mood', 'Mood', [['chosen', 'calm'], ['shown']]))).toEqual([])
    })

    it('points out the values of a decision tested and never given, or given and never tested', () => {
        expect(warned(named('decision', 'mood', 'Mood', [['set', 'calm'], ['tested', 'angry']])))
            .toEqual(['notice valueGivenNeverTested calm', 'warning valueTestedNeverGiven angry'])
        expect(warned(named('decision', 'clues', 'Clues', [['set', 'key'], ['set', 'letter'], ['tested', 'key']])))
            .toEqual(['notice valueGivenNeverTested Letter'])
    })

    it('takes the one value left untested as what the other tests failing means, for a decision holding one value only', () => {
        expect(warned(named('decision', 'mood', 'Mood', [['chosen', 'calm'], ['chosen', 'angry'], ['tested', 'calm']]))).toEqual([])
    })

    it('leaves alone what players read in their Journal', () => {
        const shownInJournal = (name: IndexedName) => {
            const project = { ...namedProject(), shown: { always: ['clues'], afterAnEnding: ['trust'], endings: null } }

            return nameWarnings([name], project, { unreachableIds: new Set() }).map(warning => warning.code)
        }

        expect(shownInJournal(named('decision', 'clues', 'Clues', [['set', 'key']]))).toEqual([])
        expect(shownInJournal(named('decision', 'clues', 'Clues', [['set', 'key'], ['set', 'letter'], ['tested', 'key']]))).toEqual([])
        expect(shownInJournal(named('counter', 'trust', 'Trust', [['changed']]))).toEqual([])
        expect(shownInJournal(named('counter', 'money', 'Money', [['changed']]))).toEqual(['counterChangedNeverTested'])
    })

    it('leaves alone a counter copied or compared with and never changed, and the values of a decision copied', () => {
        const readWhole = (name: IndexedName): IndexedName => ({
            ...name,
            uses: [...name.uses, { role: 'tested', documentId: 'chapter', nodeId: 'node', readWhole: true }],
        })

        expect(warned(readWhole(named('counter', 'trust', 'Trust', [['declared']])))).toEqual([])
        expect(warned(readWhole(named('counter', 'trust', 'Trust', [['tested']])))).toEqual(['warning counterTestedNeverChanged'])
        expect(warned(readWhole(named('decision', 'clues', 'Clues', [['set', 'key'], ['set', 'letter'], ['tested', 'key']])))).toEqual([])
    })

    it('gives a decision copied the values its source may hold, and calls none of them left over', () => {
        const warningsOf = (condition: string) => {
            const story = storyFromText([
                '[decision: Tool = Hammer | Saw | Rope]',
                '[decision: Kept = Hammer | Saw | Rope]',
                '[decision: Last = Hammer | Saw | Rope]',
                '[choice: Tool]',
                '> Hammer = Hammer',
                '> Saw = Saw',
                '[set: Kept = {Tool}]',
                '[set: Last = {Kept}]',
                '[set: Tool = {Last}]',
                `[if: ${condition}]`,
                'Yes.',
                '[end]',
            ])

            return nameWarnings(indexNames(story.project, story.chapters), story.project, storyFlow(story.chapters, []))
                .map(warning => `${warning.name.name} ${warning.valueName ?? ''} ${warning.code}`)
        }

        expect(warningsOf('Last is Hammer')).toEqual([])
        expect(warningsOf('Last is Rope')).toEqual(['Last Rope valueTestedNeverGiven'])
    })

    it('leaves alone the counters of the player\'s clock, which nothing in the story changes', () => {
        const project = namedProject()
        const hour = { id: 'hour', name: 'hour', initial: 0, clock: 'hour' as const }
        const tested = named('counter', 'hour', 'hour', [['tested']])

        expect(nameWarnings([tested], { ...project, counters: [hour] }, { unreachableIds: new Set() })).toEqual([])
    })

    it('takes the values an [else] leads to as tested, for a decision holding one value only', () => {
        const testedWithElse = (decision: IndexedName, valueId: string): IndexedName => ({
            ...decision,
            uses: [...decision.uses, { role: 'tested', documentId: 'chapter', nodeId: 'node', valueId, withElse: true }],
        })

        expect(warned(testedWithElse(named('decision', 'mood', 'Mood', [['chosen', 'calm'], ['chosen', 'angry']]), 'calm'))).toEqual([])
        expect(warned(testedWithElse(named('decision', 'clues', 'Clues', [['chosen', 'key'], ['chosen', 'letter']]), 'key')))
            .toEqual(['notice valueGivenNeverTested Letter'])
    })

    it('points out a counter declared and never used, tested and never changed, or changed and never read', () => {
        expect(warned(named('counter', 'trust', 'Trust', [['declared']]))).toEqual(['notice declaredNeverUsed'])
        expect(warned(named('counter', 'trust', 'Trust', [['tested']]))).toEqual(['warning counterTestedNeverChanged'])
        expect(warned(named('counter', 'trust', 'Trust', [['shown']]))).toEqual([])
        expect(warned(named('counter', 'trust', 'Trust', [['changed']]))).toEqual(['notice counterChangedNeverTested'])
        expect(warned(named('counter', 'trust', 'Trust', [['changed'], ['shown']]))).toEqual([])
    })

    it('points out a memory never remembered, or never tested', () => {
        expect(warned(named('memory', 'kept', 'Kept', [['tested']]))).toEqual(['warning memoryTestedNeverRemembered'])
        expect(warned(named('memory', 'kept', 'Kept', [['remembered']]))).toEqual(['notice memoryNeverTested'])
        expect(warned(named('memory', 'kept', 'Kept', [['remembered'], ['tested']]))).toEqual([])
    })

    it('points out an ending only reached where no path goes', () => {
        expect(warned(named('ending', 'empty', 'The Empty Room', []))).toEqual(['warning endingNeverReached'])
        expect(warned(named('ending', 'empty', 'The Empty Room', [['reached']]), ['node'])).toEqual(['warning endingNeverReached'])
        expect(warned(named('ending', 'empty', 'The Empty Room', [['reached'], ['reached', undefined, 'other']]), ['node'])).toEqual([])
    })

    it('points out a style no page uses, the reserved styles aside', () => {
        expect(warned(named('style', 'whisper', 'Whisper', [['declared']]))).toEqual(['notice styleNeverUsed'])
        expect(warned(named('style', 'whisper', 'Whisper', [['used']]))).toEqual([])
        expect(warned(named('style', 'title', 'Chapter Title', []))).toEqual([])
    })

    it('points out a scene no reachable play plays', () => {
        expect(warned(named('scene', 'caught', 'Caught', [['played']]), ['node'])).toEqual(['warning sceneNeverPlayed'])
        expect(warned(named('scene', 'caught', 'Caught', [['played']]))).toEqual([])
    })
})
