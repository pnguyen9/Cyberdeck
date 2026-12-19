import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import type { FoesPlace, PartyPlace } from '../src/player/partyCards'
import { usePlayerLayout } from '../src/player/usePlayerLayout'
import type { PlayerSettings } from '../src/settings/playerSettings'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

/** The layout over settings, a choice, a menu and a grid the test sets. */
function layoutOver() {
    const shown = ref<Pick<PlayerSettings, 'interfaceScale' | 'textScale'> & {
        isChoiceBelow: boolean
        isMenuFolded: boolean
        hasGauges: boolean
        grid: { columns: number; rows: number } | null
        partyPlace: PartyPlace | null
        foesPlace: FoesPlace | null
    }>({ interfaceScale: 1, textScale: 1, isChoiceBelow: false, isMenuFolded: false, hasGauges: false, grid: null, partyPlace: null, foesPlace: null })
    const layout = inScope(() => usePlayerLayout({
        settings: () => shown.value,
        isChoiceBelow: () => shown.value.isChoiceBelow,
        isMenuFolded: () => shown.value.isMenuFolded,
        hasGauges: () => shown.value.hasGauges,
        grid: () => shown.value.grid,
        partyPlace: () => shown.value.partyPlace,
        foesPlace: () => shown.value.foesPlace,
    }))

    return { layout, shown }
}

describe('the player\'s layout', () => {
    it('lays the interface out on a stage as many times smaller as it is drawn larger', () => {
        const { layout, shown } = layoutOver()

        expect(layout.interfaceStage.value).toEqual({ width: 1920, height: 1080 })
        expect(layout.boxWidth.value).toBe(1664)
        expect(layout.menuRight.value).toBe(200)
        shown.value = { ...shown.value, interfaceScale: 1.5 }
        expect(layout.interfaceStage.value).toEqual({ width: 1280, height: 720 })
        expect(layout.boxWidth.value).toBe(1184)
        expect(layout.textScale.value).toBe(1)
    })

    it('keeps the menu at its place on the stage, above a choice drawn below, and above the text box', () => {
        const { layout, shown } = layoutOver()

        expect(layout.quickMenuBottom.value).toBe(310)
        shown.value = { ...shown.value, interfaceScale: 1.5 }
        expect(layout.quickMenuBottom.value).toBe(310 / 1.5)
        shown.value = { ...shown.value, isChoiceBelow: true }
        expect(layout.quickMenuBottom.value).toBe(310)
        shown.value = { ...shown.value, interfaceScale: 1, isChoiceBelow: false }
        layout.measureTextBox(300)
        expect(layout.quickMenuBottom.value).toBe(374)
        layout.measureTextBox(null)
        expect(layout.quickMenuBottom.value).toBe(310)
    })

    it('frees the stage\'s left down to the menu\'s row while it is folded', () => {
        const { layout, shown } = layoutOver()

        layout.measureQuickMenu(60)
        expect(layout.quickMenuTop.value).toBe(370)
        expect(layout.quickMenuTopLeft.value).toBe(370)
        shown.value = { ...shown.value, isMenuFolded: true }
        expect(layout.quickMenuTopLeft.value).toBe(310)
    })

    it('gives a grid the stage above the menu, between the gauges or across below them, whichever draws larger tiles', () => {
        const { layout, shown } = layoutOver()

        shown.value = { ...shown.value, grid: { columns: 3, rows: 3 } }
        const full = { width: 1664, top: 40, height: 706 }

        expect(layout.gridArea.value).toEqual(full)
        layout.measureGauges({ 'top left': { width: 200, height: 100 } })
        expect(layout.gridArea.value).toEqual(full)
        shown.value = { ...shown.value, hasGauges: true }
        expect(layout.gridArea.value).toEqual({ width: 1376, top: 40, height: 706 })
        shown.value = { ...shown.value, grid: { columns: 8, rows: 1 } }
        expect(layout.gridArea.value).toEqual({ width: 1664, top: 160, height: 586 })
    })

    it('makes room for the party\'s row where it stands: the text box and the menu above it, the gauges and a grid under it', () => {
        const { layout, shown } = layoutOver()

        layout.measurePartyRow(110)
        expect(layout.partyRoom.value).toEqual({ above: 0, below: 0, underView: 0, partyAbove: 0 })
        shown.value = { ...shown.value, partyPlace: 'bottom' }
        expect(layout.partyRoom.value).toEqual({ above: 0, below: 126, underView: 0, partyAbove: 0 })
        expect(layout.quickMenuBottom.value).toBe(310 + 126)
        layout.measureTextBox(300)
        expect(layout.quickMenuBottom.value).toBe(374 + 126)
        shown.value = { ...shown.value, partyPlace: 'top' }
        expect(layout.partyRoom.value).toEqual({ above: 126, below: 0, underView: 0, partyAbove: 126 })
        expect(layout.quickMenuBottom.value).toBe(374)
        expect(layout.gridArea.value.top).toBe(126 + 40)
        shown.value = { ...shown.value, partyPlace: 'underView' }
        expect(layout.partyRoom.value).toEqual({ above: 0, below: 0, underView: 126, partyAbove: 0 })
        layout.measurePartyRow(null)
        expect(layout.partyRoom.value).toEqual({ above: 0, below: 0, underView: 0, partyAbove: 0 })
    })

    it('makes room for the foes\' row along the top edge, under the party\'s there, and none over a framed view', () => {
        const { layout, shown } = layoutOver()

        layout.measurePartyRow(110)
        layout.measureFoesRow(90)
        shown.value = { ...shown.value, partyPlace: 'top', foesPlace: 'top' }
        expect(layout.partyRoom.value).toEqual({ above: 126 + 106, below: 0, underView: 0, partyAbove: 126 })
        expect(layout.gridArea.value.top).toBe(126 + 106 + 40)
        shown.value = { ...shown.value, partyPlace: 'underView', foesPlace: 'overView' }
        expect(layout.partyRoom.value).toEqual({ above: 0, below: 0, underView: 126, partyAbove: 0 })
    })
})
