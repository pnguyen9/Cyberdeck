import { afterEach, describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { EMPTY_STAGE, type PlayerSnapshot, type StageState } from '@cyberdeck/core'
import { useCoveredStage } from '../src/playback/useCoveredStage'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'

afterEach(stopScopes)

const IN_TOWN: StageState = { ...EMPTY_STAGE, backgroundId: 'town' }
const FADED_TO_FOREST: StageState = { ...EMPTY_STAGE, backgroundId: 'forest', cover: 'black', coverFadeMs: 500 }

function snapshotOf(stage: StageState): PlayerSnapshot {
    return { step: { type: 'end', endingId: null }, stage, decisions: {}, counters: {}, names: {}, seed: 1, choices: [] }
}

/** The stage as drawn over a snapshot the test changes, and the fake timers it waits on. */
function coveredStageFrom(stage: StageState) {
    const timers = createFakeTimers()
    const snapshot = shallowRef(snapshotOf(stage))
    const drawnStage = inScope(() => useCoveredStage(() => snapshot.value.stage, timers.scheduler))

    /** The story moves on to `next`, and the watchers run. */
    async function moveTo(next: StageState) {
        snapshot.value = snapshotOf(next)
        await timers.pass(0)
    }
    return { timers, drawnStage, moveTo }
}

describe('the stage drawn while a fade out covers the screen', () => {
    it('stays as it was until the screen is covered, then shows what the story changed', async () => {
        const { timers, drawnStage, moveTo } = coveredStageFrom(IN_TOWN)

        await moveTo(FADED_TO_FOREST)
        expect(drawnStage.value).toBe(IN_TOWN)
        await timers.pass(499)
        expect(drawnStage.value).toBe(IN_TOWN)
        await timers.pass(1)
        expect(drawnStage.value).toBe(FADED_TO_FOREST)
    })

    it('shows the latest stage once covered, whatever changed under the cover', async () => {
        const { timers, drawnStage, moveTo } = coveredStageFrom(IN_TOWN)
        const withTint: StageState = { ...FADED_TO_FOREST, tint: 'night' }

        await moveTo(FADED_TO_FOREST)
        await timers.pass(200)
        await moveTo(withTint)
        expect(drawnStage.value).toBe(IN_TOWN)
        await timers.pass(300)
        expect(drawnStage.value).toBe(withTint)
        expect(timers.waitingCount()).toBe(0)
    })

    it('shows the new stage at once when the fade in comes before the screen is covered', async () => {
        const { timers, drawnStage, moveTo } = coveredStageFrom(IN_TOWN)
        const uncovered: StageState = { ...FADED_TO_FOREST, cover: null }

        await moveTo(FADED_TO_FOREST)
        await moveTo(uncovered)
        expect(drawnStage.value).toBe(uncovered)
        expect(timers.waitingCount()).toBe(0)
    })

    it('shows the new stage at once behind a cover that comes without a fade', async () => {
        const { drawnStage, moveTo } = coveredStageFrom(IN_TOWN)
        const coveredAtOnce: StageState = { ...FADED_TO_FOREST, coverFadeMs: 0 }

        await moveTo(coveredAtOnce)
        expect(drawnStage.value).toBe(coveredAtOnce)
    })

    it('follows the stage with no cover', async () => {
        const { drawnStage, moveTo } = coveredStageFrom(IN_TOWN)
        const inForest: StageState = { ...IN_TOWN, backgroundId: 'forest' }

        await moveTo(inForest)
        expect(drawnStage.value).toBe(inForest)
    })

    it('stops waiting for the cover once the player is gone', async () => {
        const { timers, moveTo } = coveredStageFrom(IN_TOWN)

        await moveTo(FADED_TO_FOREST)
        expect(timers.waitingCount()).toBe(1)
        stopScopes()
        expect(timers.waitingCount()).toBe(0)
    })
})
