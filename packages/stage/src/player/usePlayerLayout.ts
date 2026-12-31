import { computed, ref, watch, type ComputedRef } from 'vue'
import type { GaugePlace } from '@cyberdeck/core'
import { drawnTextScale, type PlayerSettings } from '../settings/playerSettings'
import { STAGE_HEIGHT, STAGE_WIDTH, TEXTBOX_PADDING, textboxWidth } from '../shared/textboxLayout'
import { GAUGE_INSET, type GaugeStackSizes } from './gaugeLayout'
import { contentHeight, framedBoxHeight, TIGHT_SPACING, USUAL_SPACING, type BoxSpacing } from './framedBox'
import { framedLayout, LEAVE_BUTTON_GAP, padButtonSize, type CornerMapShape, type FramedLayout } from './framedLayout'
import { gridTileSize, type GridShape } from './gridLayout'
import type { FoesPlace, PartyPlace } from './partyCards'
import type { FilledStage } from './stageWindow'

/**
 * The menu stays above the text box, or the message box under a framed view, which grow when the player chooses larger
 * text. Without a box, the menu keeps its place on the stage whatever the interface's size; under a framed view, it
 * stands over the height every box there keeps. The exception is a choice drawn below: it takes the text box's place, and
 * the menu stays above it, however tall its options, up to 310.
 */
const QUICK_MENU_BOTTOM = 310
/** The menu's gap above a choice drawn below, which stands as far from the stage's bottom edge as the text box. */
const CHOICE_ABOVE_MARGIN = 16

/** The highest a choice drawn below grows, scrolling past it: what keeps the menu under its highest place. */
export const CHOICE_BELOW_HEIGHT = QUICK_MENU_BOTTOM - USUAL_SPACING.bottom - CHOICE_ABOVE_MARGIN
/** The menu's gap above the text box. */
const TEXT_BOX_ABOVE_MARGIN = 26
/** Between a grid and what stands around it: the stage's top edge, the gauges, the menu. */
const GRID_MARGIN = { top: 40, around: 24 }
/** The least height a grid is given, however crowded the stage. */
const GRID_MINIMUM_HEIGHT = 120
/** Between the party's row and the stage's edge it runs along. */
const PARTY_ROW_MARGIN = 16

/** Between the leave button and the viewport's top and left edges, in the viewport's pixels. */
export const LEAVE_BUTTON_INSET = 12

export interface PlayerLayoutDependencies {
    settings: () => Pick<PlayerSettings, 'interfaceScale' | 'textScale'>
    /** A choice is drawn below, in the text box's place. */
    isChoiceBelow: () => boolean
    /** A walk or a street is under way, its scenes and an open panel included: the menu and the view keep their places. */
    isViewUnderWay: () => boolean
    isMenuFolded: () => boolean
    hasGauges: () => boolean
    /** The columns and rows of the grid shown, and whether its tiles touch. Null when no grid is. */
    grid: () => GridShape | null
    /** Where the party's row stands, null while none shows. */
    partyPlace: () => PartyPlace | null
    /** Where the foes' row stands, null while none shows. */
    foesPlace: () => FoesPlace | null
    /** The party stands beside a framed view, its cards shown or hidden under a panel. */
    isPartyBeside: () => boolean
    /** The corner map of a walk, null while none shows. */
    cornerMap: () => CornerMapShape | null
    /** The corners the story's dungeons show their corner maps in, whose room a framed view's columns keep. */
    mapCorners: () => readonly GaugePlace[]
    /** How the stage fills the viewport: its scale, and the viewport's size in the stage's pixels. */
    stageFit: () => FilledStage
    /** The leave button's height over the viewport's top left corner, in the viewport's pixels: 0 while it is not measured. */
    leaveButtonHeight: () => number
    /** A screen without a mouse, a finger its pointer: the movement buttons keep a fingertip's size. */
    isTouchScreen: () => boolean
}

/**
 * The room the party's and the foes' rows take from the other parts, in the interface's pixels: along the top edge,
 * which the gauges, the notices and the options stand under; or along the bottom edge, which the text box, the menu and
 * a choice drawn below stand above. 0 where it is not; beside a framed view, the cards take none.
 * `partyAbove` is the party's share of `above`, which the foes' row stands under.
 */
export interface PartyRoom {
    above: number
    below: number
    partyAbove: number
}

/** A rectangle of the interface's stage, from its top edge. */
export interface GridArea {
    width: number
    top: number
    height: number
}

export interface PlayerLayout {
    /**
     * How many times larger the interface is drawn: the text box, menus and panels. They are laid out
     * on a stage this many times smaller, then scaled up by as much over the pictures, which keep the
     * whole stage. So everything in the interface grows, a game's own CSS included, and its layout fits
     * the smaller stage.
     */
    readonly interfaceScale: ComputedRef<number>
    /** The stage the interface is laid out on, in the interface's pixels. */
    readonly interfaceStage: ComputedRef<{ width: number; height: number }>
    /** The text box's width, padding included, which the menu, a choice drawn below and a grid follow. */
    readonly boxWidth: ComputedRef<number>
    /** The menu's right end over the end of the text's lines. */
    readonly menuRight: ComputedRef<number>
    /** The text's scale in the interface's pixels, which are already drawn at its size. */
    readonly textScale: ComputedRef<number>
    /**
     * The scale of the text in the columns beside a framed view, before the columns are drawn smaller: the interface's size
     * counts in it, so that the text makes up for them. It follows the settings alone, never the columns' measured heights,
     * which it changes.
     */
    readonly columnTextScale: ComputedRef<number>
    /** Where the menu's bottom edge stands over the stage's bottom. */
    readonly quickMenuBottom: ComputedRef<number>
    /** Where the menu's top edge stands over the bottom: what goes above it (options, gauges, a grid) stays clear of its rows. */
    readonly quickMenuTop: ComputedRef<number>
    /** The menu's top edge on the stage's left: folded, it keeps only ☰, at its right end, and the left is free down to its row. */
    readonly quickMenuTopLeft: ComputedRef<number>
    /** The room the text box, the message box and a choice drawn below leave around their words and under themselves. */
    readonly boxSpacing: ComputedRef<BoxSpacing>
    /** The least height of the message box under a framed view: the height every box there keeps. */
    readonly messageHeight: ComputedRef<number>
    /** The least height of the text box's lines: under a framed view, what makes the box as high as the message box, else 0. */
    readonly textBoxLinesHeight: ComputedRef<number>
    /**
     * The grid of a `[grid]` takes the stage above the menu, at most as wide as the text box, and stays
     * clear of the gauges. It fits either between their stacks or across the stage below and above
     * them, whichever draws its tiles larger.
     */
    readonly gridArea: ComputedRef<GridArea>
    readonly partyRoom: ComputedRef<PartyRoom>
    /**
     * How far from the stage's top edge what stands in its top left corner keeps, clear of the leave button: the
     * gauges' stack there and the panels' headings. 0 while the button is not measured or stands above the stage.
     */
    readonly leaveButtonClearance: ComputedRef<number>
    /** Where a walk's or a street's framed view stands, and the columns beside it. */
    readonly framed: ComputedRef<FramedLayout>
    /** The height as drawn of the text box, or of the message box under a framed view. Null while neither is shown. */
    measureTextBox: (height: number | null) => void
    /** The height of the choice's options as drawn, which the menu stands above when they are drawn below. Null while none are shown. */
    measureChoice: (height: number | null) => void
    /** The menu's height as drawn. Null while it is not shown. */
    measureQuickMenu: (height: number | null) => void
    /** The size of each gauge stack shown, as they measure it. */
    measureGauges: (sizes: GaugeStackSizes) => void
    /** The party's row's height as drawn. Null while it is not shown. */
    measurePartyRow: (height: number | null) => void
    /** The height of the taller of the party's columns beside a framed view, before it is scaled. Null while none shows. */
    measurePartyColumns: (height: number | null) => void
    /** The foes' row's height as drawn. Null while it is not shown. */
    measureFoesRow: (height: number | null) => void
}

/** The room the party's and the foes' rows take where they stand: the foes' over a framed view take none. */
function partyRoomAt(place: PartyPlace | null, rowHeight: number, foesPlace: FoesPlace | null, foesHeight: number): PartyRoom {
    const room = rowHeight === 0 ? 0 : rowHeight + PARTY_ROW_MARGIN
    const partyAbove = place === 'top' ? room : 0
    const foesAbove = foesPlace === 'top' && foesHeight > 0 ? foesHeight + PARTY_ROW_MARGIN : 0

    return { above: partyAbove + foesAbove, below: place === 'bottom' ? room : 0, partyAbove }
}

/** Where the player's text box, menu, gauges and grid stand on the stage, from what they measure. */
export function usePlayerLayout(dependencies: PlayerLayoutDependencies): PlayerLayout {
    /** The height of the text box, or of the message box under a framed view. Null while neither is shown. */
    const boxHeight = ref<number | null>(null)
    const choiceHeight = ref(0)
    const quickMenuHeight = ref(0)
    const gaugeStackSizes = ref<GaugeStackSizes>({})
    const partyRowHeight = ref(0)
    const partyColumnsHeight = ref(0)
    const foesRowHeight = ref(0)
    const partyRoom = computed(() => partyRoomAt(dependencies.partyPlace(), partyRowHeight.value, dependencies.foesPlace(), foesRowHeight.value))

    const interfaceScale = computed(() => dependencies.settings().interfaceScale)
    const interfaceStage = computed(() => ({ width: STAGE_WIDTH / interfaceScale.value, height: STAGE_HEIGHT / interfaceScale.value }))
    const boxWidth = computed(() => textboxWidth(interfaceStage.value.width))
    const boxSpacing = computed(() =>
        dependencies.isViewUnderWay() && drawnTextScale(dependencies.settings()) > 1 ? TIGHT_SPACING : USUAL_SPACING)
    /** Where the menu stands over a box of that height, from the stage's bottom edge. */
    const menuOver = (height: number) => boxSpacing.value.bottom + height + TEXT_BOX_ABOVE_MARGIN
    const choiceBelowTop = computed(() => dependencies.isChoiceBelow() && choiceHeight.value > 0
        ? Math.min(QUICK_MENU_BOTTOM, boxSpacing.value.bottom + choiceHeight.value + CHOICE_ABOVE_MARGIN)
        : 0)
    const textScale = computed(() => drawnTextScale(dependencies.settings()) / interfaceScale.value)
    const messageHeight = computed(() => framedBoxHeight(boxWidth.value, textScale.value, boxSpacing.value))
    /** The height of the tallest box since the view came, one taller than foreseen: kept, so that the view moves once at most. */
    const tallestFramedHeight = ref(0)

    watch([dependencies.isViewUnderWay, interfaceScale, textScale], () => {
        tallestFramedHeight.value = 0
    }, { flush: 'sync' })

    const quickMenuBottom = computed(() => partyRoom.value.below + Math.max(
        dependencies.isViewUnderWay()
            ? menuOver(Math.max(messageHeight.value, tallestFramedHeight.value, boxHeight.value ?? 0))
            : Math.max(QUICK_MENU_BOTTOM / interfaceScale.value, boxHeight.value === null ? 0 : menuOver(boxHeight.value)),
        choiceBelowTop.value,
    ))
    const quickMenuTop = computed(() => quickMenuBottom.value + quickMenuHeight.value)
    const quickMenuTopLeft = computed(() => dependencies.isMenuFolded() ? quickMenuBottom.value : quickMenuTop.value)

    /**
     * How far down the interface's stage the leave button reaches, in the interface's pixels: the button stands in the
     * viewport's corner, over the stage or the band above a stage narrower than the viewport. 0 while it is not measured.
     */
    const leaveButtonReach = computed(() => {
        const { scale, height } = dependencies.stageFit()
        const buttonHeight = dependencies.leaveButtonHeight()

        if (buttonHeight === 0 || scale === 0) {
            return 0
        }
        return Math.max(0, (LEAVE_BUTTON_INSET + buttonHeight) / scale - (height - STAGE_HEIGHT) / 2) / interfaceScale.value
    })
    const leaveButtonClearance = computed(() => leaveButtonReach.value > 0 ? leaveButtonReach.value + LEAVE_BUTTON_GAP : 0)

    /**
     * How far the gauges' stacks reach into the stage. The top stacks are measured from the top edge, under the
     * party's row when it runs along it.
     * The bottom stacks stand above the menu, folded or not, and are measured from the bottom edge.
     * The widest stack is measured from its side. Where no stack stands, 0.
     */
    const gaugeReach = computed(() => {
        const reach = { top: 0, bottom: 0, side: 0 }

        for (const [place, size] of Object.entries(gaugeStackSizes.value)) {
            reach.side = Math.max(reach.side, GAUGE_INSET.side + size.width)

            if (place.startsWith('top')) {
                const top = partyRoom.value.above + GAUGE_INSET.top

                reach.top = Math.max(reach.top, (place === 'top left' ? Math.max(top, leaveButtonClearance.value) : top) + size.height)
            } else {
                const menuTop = place.endsWith('left') ? quickMenuTopLeft.value : quickMenuTop.value

                reach.bottom = Math.max(reach.bottom, menuTop + GAUGE_INSET.aboveMenu + size.height)
            }
        }
        return reach
    })

    const gridArea = computed((): GridArea => {
        const menuGap = quickMenuTop.value + GRID_MARGIN.around
        const full = {
            width: boxWidth.value,
            top: partyRoom.value.above + GRID_MARGIN.top,
            height: Math.max(GRID_MINIMUM_HEIGHT, interfaceStage.value.height - partyRoom.value.above - GRID_MARGIN.top - menuGap),
        }
        const grid = dependencies.grid()

        if (!dependencies.hasGauges() || grid === null) {
            return full
        }
        const reach = gaugeReach.value
        const between = { ...full, width: Math.min(full.width, interfaceStage.value.width - 2 * (reach.side + GRID_MARGIN.around)) }
        const top = Math.max(full.top, reach.top + GRID_MARGIN.around)
        const across = {
            ...full,
            top,
            height: Math.max(GRID_MINIMUM_HEIGHT, interfaceStage.value.height - top - Math.max(menuGap, reach.bottom + GRID_MARGIN.around)),
        }

        return gridTileSize(between, grid) >= gridTileSize(across, grid) ? between : across
    })

    return {
        interfaceScale,
        interfaceStage,
        boxWidth,
        menuRight: computed(() => (interfaceStage.value.width - boxWidth.value) / 2 + TEXTBOX_PADDING),
        textScale,
        columnTextScale: computed(() => drawnTextScale(dependencies.settings())),
        quickMenuBottom,
        quickMenuTop,
        quickMenuTopLeft,
        boxSpacing,
        messageHeight,
        textBoxLinesHeight: computed(() => dependencies.isViewUnderWay() ? contentHeight(messageHeight.value, boxSpacing.value) : 0),
        gridArea,
        partyRoom,
        leaveButtonClearance,
        framed: computed(() => framedLayout({
            stage: interfaceStage.value,
            quickMenuTop: quickMenuTop.value,
            gauges: gaugeStackSizes.value,
            cardsHeight: dependencies.isPartyBeside() ? partyColumnsHeight.value : 0,
            mapCorners: dependencies.mapCorners(),
            cornerMap: dependencies.cornerMap(),
            leaveButtonReach: leaveButtonReach.value,
            padButton: padButtonSize(dependencies.isTouchScreen(), dependencies.stageFit().scale * interfaceScale.value),
        })),
        measureTextBox: height => {
            boxHeight.value = height

            if (dependencies.isViewUnderWay()) {
                tallestFramedHeight.value = Math.max(tallestFramedHeight.value, height ?? 0)
            }
        },
        measureChoice: height => {
            choiceHeight.value = height ?? 0
        },
        measureQuickMenu: height => {
            quickMenuHeight.value = height ?? 0
        },
        measureGauges: sizes => {
            gaugeStackSizes.value = sizes
        },
        measurePartyRow: height => {
            partyRowHeight.value = height ?? 0
        },
        measurePartyColumns: height => {
            partyColumnsHeight.value = height ?? 0
        },
        measureFoesRow: height => {
            foesRowHeight.value = height ?? 0
        },
    }
}
