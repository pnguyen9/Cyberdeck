import { describe, expect, it } from 'vitest'
import type { IndexedName, NameKind, UseRole } from '../../src/project/nameUses'
import { nameWarnings } from '../../src/project/nameWarnings'
import { namedProject } from '../namedProject'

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
        const uses: UseWritten[] = [['chosen', 'calm'], ['chosen', 'angry'], ['tested', 'calm']]

        expect(warned(named('decision', 'mood', 'Mood', [['set', 'calm'], ['tested', 'angry']])))
            .toEqual(['notice valueGivenNeverTested calm', 'warning valueTestedNeverGiven angry'])
        expect(warned(named('decision', 'mood', 'Mood', uses))).toEqual(['notice valueGivenNeverTested angry'])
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
