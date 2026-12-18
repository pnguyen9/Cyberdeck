import { afterEach, describe, expect, it } from 'vitest'
import { ref, shallowRef } from 'vue'
import type { AskedName, PlayerSnapshot, PlayerStep, ShownGauge, StoredGrid, StoredPage } from '@cyberdeck/core'
import type { AskedCode } from '../src/player/useAskedCode'
import type { AskedNumber } from '../src/player/useAskedNumber'
import type { PlayerPanel } from '../src/player/usePanels'
import type { FullScreenPage } from '../src/player/usePlayerScreen'
import { useShownParts } from '../src/player/useShownParts'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

type GridStep = Extract<PlayerStep, { type: 'grid' }>
type ShownChoice = Extract<PlayerStep, { type: 'choice' }>['choice']

const PAGE = { id: 'page', speakerId: null, text: 'Hello.' } as unknown as StoredPage
const GRID: GridStep = {
    type: 'grid',
    grid: { type: 'grid', id: 'grid', counterId: 'picked', columns: 2, rows: 1, caption: 'Pick one.' } as unknown as StoredGrid,
    items: ['', ''],
}
const FULL_PAGE: FullScreenPage = { id: 'page', speaker: null, speakerClasses: [], speakerColor: null, text: 'Hello.', styles: [] }

function snapshotOf(step: PlayerStep['type'], counters: Record<string, number> = {}): PlayerSnapshot {
    return { step: { type: step }, counters } as unknown as PlayerSnapshot
}

/** The player's parts over what the game shows, each of them changed by the test. */
function partsOver() {
    const state = {
        snapshot: shallowRef(snapshotOf('page')),
        isHudShown: ref(true),
        openPanel: ref<PlayerPanel>('none'),
        page: shallowRef<StoredPage | null>(PAGE),
        visibleLength: ref(3),
        errorMessage: ref<string | null>(null),
        fullScreenPages: shallowRef<FullScreenPage[] | null>(null),
        choice: shallowRef<ShownChoice | null>(null),
        grid: shallowRef<GridStep | null>(null),
        asked: shallowRef<AskedName | null>(null),
        askedNumber: shallowRef<AskedNumber | null>(null),
        askedCode: shallowRef<AskedCode | null>(null),
        gauges: shallowRef<ShownGauge[]>([{ id: 'gauge' } as unknown as ShownGauge]),
    }
    const parts = inScope(() => useShownParts({
        snapshot: () => state.snapshot.value,
        isHudShown: () => state.isHudShown.value,
        openPanel: () => state.openPanel.value,
        page: () => state.page.value,
        visibleLength: () => state.visibleLength.value,
        errorMessage: () => state.errorMessage.value,
        fullScreenPages: () => state.fullScreenPages.value,
        choice: () => state.choice.value,
        grid: () => state.grid.value,
        asked: () => state.asked.value,
        askedNumber: () => state.askedNumber.value,
        askedCode: () => state.askedCode.value,
        gauges: () => state.gauges.value,
        menuRight: () => 40,
        quickMenuBottom: () => 120,
    }))

    return { state, parts }
}

describe('the parts of the player shown', () => {
    it('hide the text box, the questions and the gauges with the HUD', () => {
        const { state, parts } = partsOver()

        state.choice.value = { id: 'choice', options: [] } as unknown as ShownChoice
        state.asked.value = { id: 'hero', name: 'Hero', defaultName: 'Sam' }
        state.askedCode.value = { name: 'Vault door' }
        expect(parts.page.value).toBe(PAGE)
        expect(parts.askedCode.value?.name).toBe('Vault door')
        expect(parts.choice.value?.id).toBe('choice')
        expect(parts.asked.value?.name).toBe('Hero')
        expect(parts.gauges.value).toHaveLength(1)
        state.isHudShown.value = false
        expect(parts.page.value).toBeNull()
        expect(parts.choice.value).toBeNull()
        expect(parts.asked.value).toBeNull()
        expect(parts.askedNumber.value).toBeNull()
        expect(parts.askedCode.value).toBeNull()
        expect(parts.gauges.value).toEqual([])
    })

    it('start a grid at its counter\'s number, at 1 before the counter holds one, its caption in the text box', () => {
        const { state, parts } = partsOver()

        state.grid.value = GRID
        state.snapshot.value = snapshotOf('grid')
        expect(parts.grid.value?.start).toBe(1)
        expect(parts.gridCaption.value).toBe('Pick one.')
        state.snapshot.value = snapshotOf('grid', { picked: 2 })
        expect(parts.grid.value?.start).toBe(2)
        state.isHudShown.value = false
        expect(parts.grid.value).toBeNull()
        expect(parts.gridCaption.value).toBeNull()
    })

    it('type full-screen text\'s page, and show its pages whole once the story moved on from them', () => {
        const { state, parts } = partsOver()

        expect(parts.fullScreenText.value).toBeNull()
        state.fullScreenPages.value = []
        expect(parts.fullScreenText.value).toBeNull()
        state.fullScreenPages.value = [FULL_PAGE]
        expect(parts.fullScreenText.value).toEqual({ pages: [FULL_PAGE], visibleLength: 3 })
        state.page.value = null
        expect(parts.fullScreenText.value?.visibleLength).toBe(Number.POSITIVE_INFINITY)
        state.isHudShown.value = false
        expect(parts.fullScreenText.value).not.toBeNull()
    })

    it('keep the quick menu under an open panel, above the text box or low over full-screen text', () => {
        const { state, parts } = partsOver()

        expect(parts.quickMenuStyle.value).toEqual({ '--menu-right': '40px', bottom: '120px' })
        expect(parts.isQuickMenuLow.value).toBe(false)
        state.isHudShown.value = false
        expect(parts.isQuickMenuMounted.value).toBe(false)
        state.openPanel.value = 'log'
        expect(parts.isQuickMenuMounted.value).toBe(true)
        state.fullScreenPages.value = [FULL_PAGE]
        expect(parts.quickMenuStyle.value).toEqual({ '--menu-right': '40px' })
        expect(parts.isQuickMenuLow.value).toBe(true)
    })

    it('show the end screen at the end, or when the story failed', () => {
        const { state, parts } = partsOver()

        expect(parts.isEndShown.value).toBe(false)
        state.errorMessage.value = 'Broken.'
        expect(parts.isEndShown.value).toBe(true)
        state.errorMessage.value = null
        state.snapshot.value = snapshotOf('end')
        expect(parts.isEndShown.value).toBe(true)
    })
})
