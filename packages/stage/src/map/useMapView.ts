import { layOutProgressMap, type MapNode, type PlayableStory, type ProgressData, type ProgressMap, type SaveData } from '@cyberdeck/core'
import { computed, nextTick, readonly, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { InputBinding } from '../input/bindings'
import type { KeyUse } from '../input/keyUse'
import type { Clock } from '../ports/timers'
import {
    cardTowards,
    firstCard,
    firstWholeCard,
    lastColumnCard,
    layOutMap,
    tabStopCard,
    turnedPage,
    type MapAxis,
    type MapCurve,
    type MapLayout,
    type MapSide,
    type MapViewRect,
    type PageDirection,
    type ScrollPosition,
} from './mapLayout'
import { canPlayFrom, pointValues, type MapPointValue } from './mapPoints'

/** How long a page turn scrolls smoothly, during which another turn goes on from where it was going. */
const TURN_MILLISECONDS = 700

const SIDES: readonly MapSide[] = ['left', 'right', 'up', 'down']
const PAGE_TURNS: Readonly<Record<MapSide, { axis: MapAxis; direction: PageDirection }>> = {
    left: { axis: 'across', direction: -1 },
    right: { axis: 'across', direction: 1 },
    up: { axis: 'down', direction: -1 },
    down: { axis: 'down', direction: 1 },
}
const ARROW_KEYS: Readonly<Record<string, MapSide>> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }

/** What the map's scrolling area shows, and how far its content reaches. */
export interface MapScroll extends MapViewRect {
    scrollWidth: number
    scrollHeight: number
}

/** The map as drawn: its scrolling area, its cards and the page's focus. */
export interface MapScreenPort {
    /** Null while the map is not drawn. */
    scroll: () => MapScroll | null
    scrollTo: (position: ScrollPosition, isSmooth: boolean) => void
    /** Focuses a card without scrolling to it. */
    focusCard: (key: string) => void
    /** Scrolls the map just enough to show the card. */
    revealCard: (key: string, isSmooth: boolean) => void
    /** Nothing on the page has the focus, or only the map's screen does. */
    isFocusFree: () => boolean
}

/** The elements a map is drawn in, once the view has drawn them. */
export interface MapScreenElements {
    screen: () => HTMLElement | null
    scroller: () => HTMLElement | null
    card: (key: string) => HTMLElement | undefined
}

/** A key pressed on a card (`isOnCard`) or on one of its buttons. */
export interface CardKeyPress {
    code: string
    /** Ctrl, or ⌘ on a Mac. */
    isCtrl: boolean
    isAltOrShift: boolean
    isOnCard: boolean
}

/** A key pressed anywhere on the map's screen, after its card had it if it was on one. */
export interface ScreenKeyPress {
    code: string
    isRepeat: boolean
    /** Without Ctrl, Alt or ⌘. */
    isPlain: boolean
    /** A card already took it. */
    isTaken: boolean
}

/** Where a line branches, the option it follows. */
export interface MapCurveLabel {
    key: string
    text: string
    x: number
    y: number
    isHighlighted: boolean
}

export interface MapViewDependencies {
    story: () => PlayableStory
    progress: () => ProgressData
    /** An author testing the story plays from any point, `[no going back]` or not. */
    ignoresLocks: () => boolean
    /** The map explored from the story for its author: its points tell all their values. */
    isEveryPath: () => boolean
    /** The player's inputs for the map, which close it as they open it. */
    closeInputs: () => readonly InputBinding[]
    /** Whether there is more map beyond a side of the view. */
    hasMoreAt: (side: MapSide) => boolean
    lessMotion: () => boolean
    clock: Clock
    screen: MapScreenPort
    play: (save: SaveData) => void
    close: () => void
}

export interface MapView {
    readonly map: ComputedRef<ProgressMap>
    readonly layout: ComputedRef<MapLayout>
    /** Each point's values, by its key, worked out once for the map. */
    readonly values: ComputedRef<ReadonlyMap<string, readonly MapPointValue[]>>
    /** The key of the point whose values are shown over its card, until its button is pressed again. */
    readonly valuesShownOf: Readonly<Ref<string | null>>
    /** The lines of the option pointed at, or of the card focused, drawn again over the others. */
    readonly highlightedCurves: ComputedRef<readonly MapCurve[]>
    /** The labels of the lines that have one, those of the lines standing out in bold. */
    readonly curveLabels: ComputedRef<readonly MapCurveLabel[]>
    /** The card holding the map's one Tab stop. */
    readonly tabStop: ComputedRef<string | null>
    /** The sides beyond which there is more map, where a strip turns a page. */
    readonly pageSides: ComputedRef<readonly MapSide[]>
    canPlayFrom: (save: SaveData) => boolean
    isHighlighted: (curve: MapCurve) => boolean
    /** A card's buttons, and the card itself, are reached by Tab on the map's one Tab stop only. */
    tabIndexOf: (node: MapNode) => 0 | -1
    toggleValues: (key: string) => void
    hideValues: () => void
    /** An option's button pointed at or focused: its line stands out. */
    highlightOption: (pointKey: string, optionId: string) => void
    clearHighlight: () => void
    /** The focus entered a card or one of its buttons: the card takes the Tab stop. */
    chooseCard: (key: string) => void
    /** A card has the focus, or none (null): its lines stand out. */
    focusCardShown: (key: string | null) => void
    /** Turns a page towards a side: the focus follows to the first card wholly on the new page. */
    turnPage: (side: MapSide) => void
    /** The player scrolled the map themselves: a page turn goes on from where the view is. */
    forgetTurn: () => void
    /** Scrolls the card with the Tab stop into view, as the map opens. */
    revealTabStop: () => void
    pressCardKey: (node: MapNode, press: CardKeyPress) => KeyUse
    /** Whether the key closed the map. */
    pressScreenKey: (press: ScreenKeyPress) => boolean
}

/** The map of the paths explored: its layout, its focus and Tab stop, its highlights and page turns. */
export function useMapView(dependencies: MapViewDependencies): MapView {
    const { screen, clock } = dependencies
    const map = computed(() => layOutProgressMap(dependencies.progress(), dependencies.story()))
    const layout = computed(() => layOutMap(map.value))
    const values = computed(() => new Map(map.value.nodes.flatMap(node => node.type === 'point'
        ? [[node.key, pointValues(node.point.save, dependencies.story(), dependencies.progress(), dependencies.isEveryPath())] as const]
        : [])))
    const valuesShownOf = ref<string | null>(null)
    /** The option pointed at or focused, as `<point key>/<option id>`. */
    const highlighted = ref<string | null>(null)
    const focusedCard = ref<string | null>(null)
    /** The card last focused, which keeps the Tab stop while it is on the map. */
    const chosenCard = ref<string | null>(null)
    const tabStop = computed(() => tabStopCard(map.value, chosenCard.value))

    const isHighlighted = (curve: MapCurve) => curve.option === highlighted.value || curve.from === focusedCard.value
    const playableFrom = (save: SaveData) => canPlayFrom(save, dependencies.progress(), dependencies.ignoresLocks())

    /**
     * Where a page turn is taking the view, while it scrolls smoothly there: a turn following quickly
     * on another goes on from it, not from wherever the scrolling has got to. The player scrolling the
     * map in between (wheel, pointer, arrows) forgets it.
     */
    let turning: { left: number; top: number; startedAt: number } | null = null

    function forgetTurn() {
        turning = null
    }

    /** Scrolls the map to a position, as near as the map allows, and tells where the view lands. */
    function scrollMapTo(position: Partial<ScrollPosition>): ScrollPosition | null {
        const scroll = screen.scroll()

        if (scroll === null) {
            return null
        }
        const left = Math.min(Math.max(0, position.left ?? scroll.left), scroll.scrollWidth - scroll.width)
        const top = Math.min(Math.max(0, position.top ?? scroll.top), scroll.scrollHeight - scroll.height)

        turning = { left, top, startedAt: clock.now() }
        screen.scrollTo({ left, top }, !dependencies.lessMotion())
        return { left, top }
    }

    function moveFocus(key: string, reveals: boolean) {
        screen.focusCard(key)

        if (reveals) {
            forgetTurn()
            screen.revealCard(key, !dependencies.lessMotion())
        }
    }

    function turnPage(side: MapSide) {
        const scroll = screen.scroll()

        if (scroll === null) {
            return
        }
        const { axis, direction } = PAGE_TURNS[side]
        const from = turning !== null && clock.now() - turning.startedAt < TURN_MILLISECONDS ? turning : scroll
        const view = { left: from.left, top: from.top, width: scroll.width, height: scroll.height }
        const landed = scrollMapTo(turnedPage(layout.value, view, axis, direction))

        if (landed === null) {
            return
        }
        // With no card wholly on the new page, the focus stays.
        const first = firstWholeCard(map.value, layout.value, { ...landed, width: scroll.width, height: scroll.height }, axis)

        if (first !== undefined) {
            moveFocus(first.key, false)
        }
    }

    /**
     * The keys of the map, on a card or one of its buttons. The arrows go from card to card, and Ctrl
     * with an arrow turns a page. Home goes to the first card, End to the first card of the last
     * column. On a card, Enter plays from it and Escape closes the map. On a button, Escape goes back
     * to its card.
     */
    function pressCardKey(node: MapNode, press: CardKeyPress): KeyUse {
        if (press.isAltOrShift) {
            return 'unused'
        }
        const arrow = ARROW_KEYS[press.code]

        if (arrow !== undefined) {
            if (press.isCtrl) {
                turnPage(arrow)
            } else {
                const next = cardTowards(map.value, node, arrow)

                if (next !== undefined) {
                    moveFocus(next.key, true)
                }
            }
            return 'used'
        }

        if ((press.code === 'Home' || press.code === 'End') && !press.isCtrl) {
            const isHome = press.code === 'Home'
            const target = isHome ? firstCard(map.value) : lastColumnCard(map.value)

            scrollMapTo(isHome ? { left: 0, top: 0 } : { left: Infinity, top: layout.value.lastColumnScrollTop })

            if (target !== undefined) {
                moveFocus(target.key, false)
            }
            return 'used'
        }

        if (press.code === 'Escape') {
            if (press.isOnCard) {
                dependencies.close()
            } else {
                moveFocus(node.key, false)
            }
            return 'kept'
        }
        const isEnter = press.code === 'Enter' || press.code === 'NumpadEnter'

        if (isEnter && press.isOnCard && node.type === 'point' && playableFrom(node.point.save)) {
            // The player that opens in the map's place listens to the window: this Enter is not its own.
            dependencies.play(node.point.save)
            return 'kept'
        }
        return 'unused'
    }

    /**
     * Escape, or the player's key for the map, closes the map from anywhere on it: a header button, its
     * background, an empty map. A card's buttons keep these keys for themselves.
     */
    function pressScreenKey(press: ScreenKeyPress): boolean {
        const isMapKey = !press.isRepeat && press.isPlain
      && dependencies.closeInputs().some(input => input.type === 'key' && input.code === press.code)

        if ((press.code === 'Escape' || isMapKey) && !press.isTaken) {
            dependencies.close()
            return true
        }
        return false
    }

    /** A map drawn only once explored takes the focus then, unless something else has it. */
    watch(() => map.value.nodes.length > 0, isDrawn => {
        const isFocusFree = screen.isFocusFree()

        if (isDrawn) {
            void nextTick(() => {
                if (tabStop.value !== null) {
                    if (isFocusFree) {
                        screen.focusCard(tabStop.value)
                    }
                    screen.revealCard(tabStop.value, false)
                }
            })
        }
    })

    return {
        map,
        layout,
        values,
        valuesShownOf: readonly(valuesShownOf),
        highlightedCurves: computed(() => layout.value.curves.filter(isHighlighted)),
        curveLabels: computed(() => layout.value.curves.flatMap(curve => curve.label === null
            ? []
            : [{ key: curve.key, ...curve.label, isHighlighted: isHighlighted(curve) }])),
        tabStop,
        pageSides: computed(() => SIDES.filter(side => dependencies.hasMoreAt(side))),
        canPlayFrom: playableFrom,
        isHighlighted,
        tabIndexOf: node => node.key === tabStop.value ? 0 : -1,
        toggleValues: key => {
            valuesShownOf.value = valuesShownOf.value === key ? null : key
        },
        hideValues: () => {
            valuesShownOf.value = null
        },
        highlightOption: (pointKey, optionId) => {
            highlighted.value = `${pointKey}/${optionId}`
        },
        clearHighlight: () => {
            highlighted.value = null
        },
        chooseCard: key => {
            chosenCard.value = key
        },
        focusCardShown: key => {
            focusedCard.value = key
        },
        turnPage,
        forgetTurn,
        revealTabStop: () => {
            if (tabStop.value !== null) {
                screen.revealCard(tabStop.value, false)
            }
        },
        pressCardKey,
        pressScreenKey,
    }
}
