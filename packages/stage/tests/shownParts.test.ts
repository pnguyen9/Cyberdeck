import { afterEach, describe, expect, it } from 'vitest'
import { ref, shallowRef } from 'vue'
import type { PlayerSnapshot, PlayerStep, ShownGauge, StoredGrid, StoredPage } from '@cyberdeck/core'
import type { AskedField } from '../src/player/useAskedQuestion'
import type { PlayerPanel } from '../src/player/usePanels'
import type { FullScreenPage } from '../src/player/usePlayerScreen'
import type { PartyCard } from '../src/player/partyCards'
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
        keptPage: shallowRef<StoredPage | null>(null),
        cardMove: ref<string | null>(null),
        visibleLength: ref(3),
        errorMessage: ref<string | null>(null),
        fullScreenPages: shallowRef<FullScreenPage[] | null>(null),
        choice: shallowRef<ShownChoice | null>(null),
        isStreet: ref(false),
        isViewFramed: ref(false),
        grid: shallowRef<GridStep | null>(null),
        askedField: shallowRef<AskedField | null>(null),
        gauges: shallowRef<ShownGauge[]>([{ id: 'gauge' } as unknown as ShownGauge]),
    }
    const parts = inScope(() => useShownParts({
        snapshot: () => state.snapshot.value,
        counters: () => [{ id: 'picked', name: 'Picked', initial: 2 }],
        isHudShown: () => state.isHudShown.value,
        openPanel: () => state.openPanel.value,
        page: () => state.page.value,
        keptPage: () => state.keptPage.value,
        cardMove: () => state.cardMove.value,
        visibleLength: () => state.visibleLength.value,
        errorMessage: () => state.errorMessage.value,
        fullScreenPages: () => state.fullScreenPages.value,
        choice: () => state.choice.value,
        isStreet: () => state.isStreet.value,
        isViewFramed: () => state.isViewFramed.value,
        grid: () => state.grid.value,
        askedField: () => state.askedField.value,
        gauges: () => state.gauges.value,
        partyGauges: () => [],
        party: () => [{ characterId: 'bryn' } as unknown as PartyCard],
        partyPlace: () => 'top',
        foes: () => [{ characterId: 'rat', key: 'rat/A', name: 'Rat A' }, { characterId: 'bat', key: 'bat', name: 'Bat' }] as unknown as PartyCard[],
        foesPlace: () => 'overView',
        foesPresent: names => `Foes: ${names.join(', ')}.`,
        menuRight: () => 40,
        quickMenuBottom: () => 120,
    }))

    return { state, parts }
}

describe('the parts of the player shown', () => {
    it('draw a choice under a framed view below, in the message box\'s place, and keep the party\'s cards to check whatever shows', () => {
        const { state, parts } = partsOver()

        state.choice.value = { id: 'choice', options: [] } as unknown as ShownChoice
        expect(parts.choice.value?.below).toBeUndefined()
        state.isViewFramed.value = true
        expect(parts.choice.value?.below).toBe(true)
        state.isHudShown.value = false
        expect([parts.party.value, parts.checkedParty.value.length]).toEqual([[], 1])
    })

    it('leave a choice on cards under a framed view over the view while the page asking it keeps the message box\'s place', () => {
        const { state, parts } = partsOver()

        state.choice.value = { id: 'choice', options: [], onCards: 'party' } as unknown as ShownChoice
        state.isViewFramed.value = true
        expect(parts.choice.value?.below).toBe(true)
        state.keptPage.value = PAGE
        expect(parts.choice.value?.below).toBeUndefined()
    })

    it('draw a choice shown as a street apart from the menu of options, with the HUD', () => {
        const { state, parts } = partsOver()

        state.choice.value = { id: 'choice', options: [] } as unknown as ShownChoice
        state.isStreet.value = true
        expect([parts.choice.value, parts.isStreetShown.value]).toEqual([null, true])
        state.isHudShown.value = false
        expect(parts.isStreetShown.value).toBe(false)
    })

    it('hide the text box, the questions, the gauges and the party\'s cards with the HUD', () => {
        const { state, parts } = partsOver()

        state.choice.value = { id: 'choice', options: [] } as unknown as ShownChoice
        state.askedField.value = { label: 'Vault door' } as unknown as AskedField
        state.keptPage.value = PAGE
        expect(parts.page.value).toBe(PAGE)
        expect(parts.keptPage.value).toBe(PAGE)
        expect(parts.askedField.value?.label).toBe('Vault door')
        expect(parts.choice.value?.id).toBe('choice')
        expect(parts.gauges.value).toHaveLength(1)
        expect(parts.party.value).toHaveLength(1)
        expect(parts.partyPlace.value).toBe('top')
        expect(parts.foesPlace.value).toBe('overView')
        expect(parts.foesAnnouncement.value).toBe('Foes: Rat A, Bat.')
        state.isHudShown.value = false
        expect(parts.foes.value).toEqual([])
        expect(parts.foesAnnouncement.value).toBe('')
        expect(parts.page.value).toBeNull()
        expect(parts.keptPage.value).toBeNull()
        expect(parts.choice.value).toBeNull()
        expect(parts.askedField.value).toBeNull()
        expect(parts.gauges.value).toEqual([])
        expect(parts.party.value).toEqual([])
    })

    it('start a grid at its counter\'s number, its starting value before the story changes it, its caption in the text box', () => {
        const { state, parts } = partsOver()

        state.grid.value = GRID
        state.snapshot.value = snapshotOf('grid')
        expect(parts.grid.value?.start).toBe(2)
        expect(parts.gridCaption.value).toBe('Pick one.')
        state.snapshot.value = snapshotOf('grid', { picked: 1 })
        expect(parts.grid.value?.start).toBe(1)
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
