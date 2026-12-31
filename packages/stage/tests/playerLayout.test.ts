import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import type { FoesPlace, PartyPlace } from '../src/player/partyCards'
import { CHOICE_BELOW_HEIGHT, usePlayerLayout } from '../src/player/usePlayerLayout'
import type { PlayerSettings } from '../src/settings/playerSettings'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

/** The layout over settings, a choice, a menu and a grid the test sets. */
function layoutOver() {
    const shown = ref<Pick<PlayerSettings, 'interfaceScale' | 'textScale'> & {
        isChoiceBelow: boolean
        isViewUnderWay: boolean
        isMenuFolded: boolean
        hasGauges: boolean
        grid: { columns: number; rows: number } | null
        partyPlace: PartyPlace | null
        foesPlace: FoesPlace | null
    }>({
        interfaceScale: 1, textScale: 1, isChoiceBelow: false, isViewUnderWay: false, isMenuFolded: false, hasGauges: false,
        grid: null, partyPlace: null, foesPlace: null,
    })
    /** The stage filling a 1280 × 720 window by default, the leave button not measured yet, a mouse its pointer. */
    const fit = ref({ scale: 2 / 3, width: 1920, height: 1080, leaveButtonHeight: 0, isTouchScreen: false })
    const layout = inScope(() => usePlayerLayout({
        settings: () => shown.value,
        isChoiceBelow: () => shown.value.isChoiceBelow,
        isViewUnderWay: () => shown.value.isViewUnderWay,
        isMenuFolded: () => shown.value.isMenuFolded,
        hasGauges: () => shown.value.hasGauges,
        grid: () => shown.value.grid,
        partyPlace: () => shown.value.partyPlace,
        foesPlace: () => shown.value.foesPlace,
        isPartyBeside: () => shown.value.partyPlace === 'beside',
        cornerMap: () => null,
        mapCorners: () => [],
        stageFit: () => fit.value,
        leaveButtonHeight: () => fit.value.leaveButtonHeight,
        isTouchScreen: () => fit.value.isTouchScreen,
    }))

    return { layout, shown, fit }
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
        expect(layout.columnTextScale.value).toBe(1.5)
    })

    it('keeps the menu at its place on the stage, above a choice drawn below, and above the text box', () => {
        const { layout, shown } = layoutOver()

        expect(layout.quickMenuBottom.value).toBe(310)
        shown.value = { ...shown.value, interfaceScale: 1.5 }
        expect(layout.quickMenuBottom.value).toBe(310 / 1.5)
        shown.value = { ...shown.value, isChoiceBelow: true }
        expect(layout.quickMenuBottom.value).toBe(310 / 1.5)
        layout.measureChoice(180)
        expect(layout.quickMenuBottom.value).toBe(48 + 180 + 16)
        layout.measureChoice(246)
        expect(layout.quickMenuBottom.value).toBe(310)
        layout.measureChoice(null)
        shown.value = { ...shown.value, interfaceScale: 1, isChoiceBelow: false }
        layout.measureTextBox(300)
        expect(layout.quickMenuBottom.value).toBe(374)
        layout.measureTextBox(null)
        expect(layout.quickMenuBottom.value).toBe(310)
    })

    it('keeps the menu at one place under a framed view, over a message, a page and a choice, at any size', () => {
        const { layout, shown } = layoutOver()

        for (const [interfaceScale, textScale, height, frame, margins] of [[1, 1, 240, 88, 74], [1.5, 1, 245, 52, 46], [1, 1.5, 349, 52, 46]] as const) {
            shown.value = { ...shown.value, interfaceScale, textScale, isViewUnderWay: true, isChoiceBelow: false }
            expect(layout.messageHeight.value).toBe(height)
            expect(layout.textBoxLinesHeight.value).toBe(height - frame)
            layout.measureTextBox(height)
            expect(layout.quickMenuBottom.value).toBe(height + margins)
            layout.measureTextBox(null)
            shown.value = { ...shown.value, isChoiceBelow: true }
            layout.measureChoice(CHOICE_BELOW_HEIGHT)
            expect(layout.quickMenuBottom.value).toBe(height + margins)
        }
    })

    it('keeps the room of a box taller than foreseen until the framed view goes or the sizes change', () => {
        const { layout, shown } = layoutOver()

        shown.value = { ...shown.value, isViewUnderWay: true }
        layout.measureTextBox(300)
        layout.measureTextBox(null)
        expect(layout.quickMenuBottom.value).toBe(374)
        shown.value = { ...shown.value, interfaceScale: 1.5 }
        expect(layout.quickMenuBottom.value).toBe(291)
        layout.measureTextBox(400)
        layout.measureTextBox(null)
        shown.value = { ...shown.value, interfaceScale: 1, isViewUnderWay: false }
        expect(layout.quickMenuBottom.value).toBe(310)
        expect(layout.textBoxLinesHeight.value).toBe(0)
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
        expect(layout.partyRoom.value).toEqual({ above: 0, below: 0, partyAbove: 0 })
        shown.value = { ...shown.value, partyPlace: 'bottom' }
        expect(layout.partyRoom.value).toEqual({ above: 0, below: 126, partyAbove: 0 })
        expect(layout.quickMenuBottom.value).toBe(310 + 126)
        layout.measureTextBox(300)
        expect(layout.quickMenuBottom.value).toBe(374 + 126)
        shown.value = { ...shown.value, partyPlace: 'top' }
        expect(layout.partyRoom.value).toEqual({ above: 126, below: 0, partyAbove: 126 })
        expect(layout.quickMenuBottom.value).toBe(374)
        expect(layout.gridArea.value.top).toBe(126 + 40)
        shown.value = { ...shown.value, partyPlace: 'beside' }
        expect(layout.partyRoom.value).toEqual({ above: 0, below: 0, partyAbove: 0 })
        layout.measurePartyRow(null)
        expect(layout.partyRoom.value).toEqual({ above: 0, below: 0, partyAbove: 0 })
    })

    it('makes room for the foes\' row along the top edge, under the party\'s there, and none over a framed view', () => {
        const { layout, shown } = layoutOver()

        layout.measurePartyRow(110)
        layout.measureFoesRow(90)
        shown.value = { ...shown.value, partyPlace: 'top', foesPlace: 'top' }
        expect(layout.partyRoom.value).toEqual({ above: 126 + 106, below: 0, partyAbove: 126 })
        expect(layout.gridArea.value.top).toBe(126 + 106 + 40)
        shown.value = { ...shown.value, partyPlace: 'beside', foesPlace: 'overView' }
        expect(layout.partyRoom.value).toEqual({ above: 0, below: 0, partyAbove: 0 })
    })

    it('keeps the framed view\'s left column under the leave button, wherever the stage stands in the window', () => {
        const { layout, fit } = layoutOver()

        expect(layout.framed.value.leftBandTop).toBe(32)
        fit.value = { ...fit.value, leaveButtonHeight: 30 }
        expect(layout.framed.value.leftBandTop).toBeCloseTo(42 * 1.5 + 8)
        fit.value = { ...fit.value, height: 1080 + 2 * 60 }
        expect(layout.framed.value.leftBandTop).toBeCloseTo(32)
    })

    it('keeps the top left gauges and the panels\' headings clear of the leave button, once it is measured', () => {
        const { layout, shown, fit } = layoutOver()

        expect(layout.leaveButtonClearance.value).toBe(0)
        fit.value = { ...fit.value, leaveButtonHeight: 30 }
        expect(layout.leaveButtonClearance.value).toBeCloseTo(42 * 1.5 + 8)
        shown.value = { ...shown.value, hasGauges: true, grid: { columns: 8, rows: 1 } }
        layout.measureGauges({ 'top left': { width: 300, height: 100 } })
        expect(layout.gridArea.value.top).toBeCloseTo(42 * 1.5 + 8 + 100 + 24)
    })

    it('draws the movement buttons a fingertip wide on a touch screen whose stage is drawn small', () => {
        const { layout, fit } = layoutOver()

        fit.value = { ...fit.value, scale: 0.36, isTouchScreen: true }
        expect(layout.framed.value.padButton).toBeCloseTo(44 / 0.36)
        fit.value = { ...fit.value, isTouchScreen: false }
        expect(layout.framed.value.padButton).toBe(72)
    })
})
