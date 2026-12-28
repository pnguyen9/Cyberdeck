import { computed, type ComputedRef } from 'vue'
import { wholeCountIn, type Counter, type PlayerSnapshot, type PlayerStep, type ShownGauge, type StoredChoice, type StoredPage } from '@cyberdeck/core'
import type { AskedField } from './useAskedQuestion'
import type { PlayerPanel } from './usePanels'
import type { FullScreenPage } from './usePlayerScreen'
import type { FoesPlace, PartyCard, PartyPlace } from './partyCards'
import type { GaugeRow } from './gaugeLayout'

type ShownChoice = Extract<PlayerStep, { type: 'choice' }>['choice']
type GridStep = Extract<PlayerStep, { type: 'grid' }>

export interface ShownPartsDependencies {
    snapshot: () => PlayerSnapshot
    /** The story's counters: a grid's focus starts on the tile its counter holds. */
    counters: () => readonly Counter[]
    /** Whether the text, the choices and the menu show: see `Playback.isHudShown`. */
    isHudShown: () => boolean
    openPanel: () => PlayerPanel
    page: () => StoredPage | null
    keptPage: () => StoredPage | null
    cardMove: () => string | null
    visibleLength: () => number
    isOver: () => boolean
    fullScreenPages: () => FullScreenPage[] | null
    choice: () => ShownChoice | null
    /** The choice shown is a street, drawn one building at a time. */
    isStreet: () => boolean
    /** A walk's or a street's framed view shows: the choices stand in the message box's place under it. */
    isViewFramed: () => boolean
    grid: () => GridStep | null
    askedField: () => AskedField | null
    gauges: () => ShownGauge[]
    /** The gauges of the whole party, `on the party`, shown in the party check. */
    partyGauges: () => GaugeRow[]
    /** The party's cards, `[party]`. */
    party: () => PartyCard[]
    /** Where the party's row stands, null while none shows. */
    partyPlace: () => PartyPlace | null
    /** The foes' cards, `[foes]`. */
    foes: () => PartyCard[]
    /** Where the foes' row stands, null while none shows. */
    foesPlace: () => FoesPlace | null
    /** What screen readers hear of the foes present, from their names, `Foes: Rat A, Rat B and Bat.` */
    foesPresent: (names: string[]) => string
    /** How far from the stage's right edge the quick menu stands, and from its bottom under a text box. */
    menuRight: () => number
    quickMenuBottom: () => number
}

/** Full-screen text, with how much of its last page is typed. */
export interface ShownFullScreenText {
    pages: FullScreenPage[]
    visibleLength: number
}

/** A grid, with the number its counter starts it at. */
export interface ShownGrid extends GridStep {
    start: number
}

export interface ShownParts {
    /** The gauges over the stage: none while the HUD is hidden. */
    gauges: ComputedRef<ShownGauge[]>
    /** The party's cards where they stand: none while the HUD is hidden, nor while they hide beside a framed view. */
    party: ComputedRef<PartyCard[]>
    /** The party's cards checked full screen, every one, whatever shows. */
    checkedParty: ComputedRef<PartyCard[]>
    /** The gauges of the whole party over its cards checked full screen. */
    partyGauges: ComputedRef<GaugeRow[]>
    /** Where the party's row stands: under a framed view, along the bottom edge or along the top. */
    partyPlace: ComputedRef<PartyPlace>
    /** The foes' cards: none while the HUD is hidden. */
    foes: ComputedRef<PartyCard[]>
    /** Where the foes' row stands: over a framed view, or along the top under the party's row there. */
    foesPlace: ComputedRef<FoesPlace>
    /** The foes present, for screen readers: empty without foes. */
    foesAnnouncement: ComputedRef<string>
    /**
     * Full-screen text, null in a text box. Its pages show whole between pages, once the story moved on
     * to a choice or a question. Kept while the HUD is hidden: the view only hides it.
     */
    fullScreenText: ComputedRef<ShownFullScreenText | null>
    /** The page in the text box, null while the HUD is hidden. */
    page: ComputedRef<StoredPage | null>
    /** The page read before a code is asked or a choice on cards, kept in the text box meanwhile: see `PlayerScreen.keptPage`. */
    keptPage: ComputedRef<StoredPage | null>
    /** The move a choice on cards is picked for, which its prompt names: see `PlayerScreen.cardMove`. */
    cardMove: ComputedRef<string | null>
    /** A grid's caption, kept in the text box while the grid waits. */
    gridCaption: ComputedRef<string | null>
    /** A choice shown as a menu of options: a street is drawn apart. */
    choice: ComputedRef<ShownChoice | null>
    /** A choice shown as a street, its building faced in view. */
    isStreetShown: ComputedRef<boolean>
    grid: ComputedRef<ShownGrid | null>
    /** The field of the name, the number or the code asked. */
    askedField: ComputedRef<AskedField | null>
    /** The menu and the walk stay on the page, hidden, while a panel is open: closing it gives the focus back to the button that opened it. */
    isHudMounted: ComputedRef<boolean>
    /** Over full-screen text the menu sits low, in its corner; under a text box, above it. */
    isQuickMenuLow: ComputedRef<boolean>
    quickMenuStyle: ComputedRef<Record<string, string>>
    /** The end screen: at the story's end, or when the story failed. */
    isEndShown: ComputedRef<boolean>
}

/**
 * Whether a choice is drawn below, in the text box's place: where the author asks for it, and any over a framed view,
 * but one on cards, which shows only how to pick one, while the page asking it keeps the message box's place.
 */
export function isDrawnBelow(choice: StoredChoice | null, isViewFramed: boolean, keptPage: StoredPage | null): boolean {
    return choice !== null && (choice.below === true || isViewFramed && (choice.onCards === undefined || keptPage === null))
}

/** Which of the player's parts show over the stage, and what each shows, as the HUD and the panels allow. */
export function useShownParts(dependencies: ShownPartsDependencies): ShownParts {
    const { isHudShown } = dependencies
    /** A part of the HUD: null while the HUD is hidden. */
    const inHud = <Part>(part: () => Part | null) => computed(() => isHudShown() ? part() : null)
    const grid = inHud(dependencies.grid)
    const isFullScreen = computed(() => dependencies.fullScreenPages() !== null)
    const foes = computed(() => isHudShown() ? dependencies.foes() : [])

    return {
        gauges: computed(() => isHudShown() ? dependencies.gauges() : []),
        party: computed(() => isHudShown() && dependencies.partyPlace() !== null ? dependencies.party() : []),
        checkedParty: computed(() => dependencies.party()),
        partyGauges: computed(() => dependencies.partyGauges()),
        partyPlace: computed(() => dependencies.partyPlace() ?? 'bottom'),
        foes,
        foesPlace: computed(() => dependencies.foesPlace() ?? 'top'),
        foesAnnouncement: computed(() => foes.value.length === 0 ? '' : dependencies.foesPresent(foes.value.map(card => card.name))),
        fullScreenText: computed(() => {
            const pages = dependencies.fullScreenPages()

            return pages === null || pages.length === 0
                ? null
                : { pages, visibleLength: dependencies.page() === null ? Number.POSITIVE_INFINITY : dependencies.visibleLength() }
        }),
        page: inHud(dependencies.page),
        keptPage: inHud(dependencies.keptPage),
        cardMove: inHud(dependencies.cardMove),
        gridCaption: computed(() => grid.value?.grid.caption ?? null),
        choice: inHud(() => {
            const choice = dependencies.isStreet() ? null : dependencies.choice()

            return choice !== null && choice.below !== true && isDrawnBelow(choice, dependencies.isViewFramed(), dependencies.keptPage())
                ? { ...choice, below: true as const }
                : choice
        }),
        isStreetShown: computed(() => isHudShown() && dependencies.isStreet()),
        grid: computed(() => grid.value === null
            ? null
            : { ...grid.value, start: wholeCountIn(dependencies.counters(), dependencies.snapshot().counters, grid.value.grid.counterId) }),
        askedField: inHud(dependencies.askedField),
        isHudMounted: computed(() => isHudShown() || dependencies.openPanel() !== 'none'),
        isQuickMenuLow: isFullScreen,
        quickMenuStyle: computed(() => ({
            '--menu-right': `${String(dependencies.menuRight())}px`,
            ...isFullScreen.value ? {} : { bottom: `${String(dependencies.quickMenuBottom())}px` },
        })),
        isEndShown: computed(dependencies.isOver),
    }
}
