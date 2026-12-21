import type { StageCatalog, StoredGrid } from '@cyberdeck/core'
import { computed, onScopeDispose, readonly, ref, type ComputedRef, type Ref } from 'vue'
import { marksTile, MOUSE_BUTTON, type Bindings } from '../input/bindings'
import { createTouchTracker, type TouchSurroundings } from '../input/touchTracker'
import type { Messages } from '../i18n/messages'
import { ARROW_DIRECTIONS, boxToward } from '../input/arrowNavigation'
import type { KeyUse } from '../input/keyUse'
import type { PlayerPagePort } from '../input/playerPage'
import { gridGap, gridTileSize } from './gridLayout'

export interface GridMenuDependencies {
    grid: () => StoredGrid
    items: () => readonly string[]
    catalog: () => StageCatalog
    bindings: () => Bindings
    /** What the grid may take on the stage. */
    area: () => { width: number; height: number }
    /** The player's, for its long presses. */
    touchSurroundings: TouchSurroundings
    /** The number of the tile an element is in. Null for an element outside the tiles. */
    tileAt: (target: EventTarget | null) => number | null
    /** Gives the keyboard focus to a tile's button, once drawn. */
    focusTile: (number: number) => void
    /** The keys pressed anywhere on the page: an arrow pressed away from the tiles brings the focus back to them. */
    page: Pick<PlayerPagePort, 'listenToInputs'>
    /** Whether the arrows are the grid's: no panel covers it. */
    takesKeys: () => boolean
    pick: (number: number) => void
    mark: (number: number) => void
    /** The tiles' names: a tile's number, with its picture's name when it has one. */
    messages: () => Pick<Messages, 'formatCount'> & { readonly player: Pick<Messages['player'], 'gridTile'> }
}

/** A key pressed on the grid: `isRepeat` for a key held down, repeating. */
export interface GridKeyPress {
    key: string
    code: string
    isRepeat: boolean
}

/** A place of the grid, numbered from 1, with the picture its list names, or none. */
export interface GridTile {
    number: number
    item: string
    label: string
    url: string | null
}

export interface GridMenu {
    tiles: ComputedRef<GridTile[]>
    /** The side of a tile, in stage pixels. */
    tileSize: ComputedRef<number>
    /** The space between tiles, in stage pixels: none on a grid edge to edge. */
    gap: ComputedRef<number>
    /** The tiles touch, each picture drawing its own border if it has one. */
    isEdgeToEdge: ComputedRef<boolean>
    /** The size of a value written on a tile without a picture. */
    fontSize: ComputedRef<number>
    /** The tile the keyboard is on, which Tab stops at. */
    focused: Readonly<Ref<number>>
    /** Moves the keyboard to a tile, the nearest one for a number off the grid. */
    moveFocusTo: (number: number) => void
    /** A tile got the focus, by the keyboard or the mouse. */
    onTileFocus: (number: number) => void
    /**
     * The arrows move from tile to tile the way they stand (`boxToward`), Enter or Space picks, and the *Mark a tile* keys mark. Enter and Space
     * repeating, held down from the page before the grid, pick nothing.
     */
    pressKey: (press: GridKeyPress) => KeyUse
    onTileClick: (number: number) => void
    /**
     * A mouse button pressed, let go of or asking for its menu on a tile, `number` null when pressed.
     * True when the grid takes it: the player's own use of it waits.
     */
    onTileButton: (event: MouseEvent, number: number | null) => boolean
    /**
     * A mouse button pressed, let go of or asking for its menu anywhere on the grid, tiles left to
     * `onTileButton`. True when the grid swallows it: on a grid that marks, the right button and the
     * *Mark a tile* buttons landing between tiles do nothing, so that the interface stays.
     */
    onAreaButton: (event: MouseEvent) => boolean
    onPointerDown: (event: PointerEvent) => void
    onPointerMove: (event: PointerEvent) => void
    onPointerUp: (event: PointerEvent) => void
    onPointerCancel: (event: PointerEvent) => void
}

/**
 * A choice shown as rows of picture buttons: which inputs pick a tile and which mark it, and where the
 * keyboard goes from tile to tile. The touch tracker's long press waiting is forgotten with the scope.
 */
export function useGridMenu(dependencies: GridMenuDependencies): GridMenu {
    const { grid, items, bindings, tileAt } = dependencies

    /**
     * A grid that marks too, `marking Flag`: the player's *Mark a tile* inputs, F and a right click unless
     * changed, mark a tile rather than pick it. Elsewhere, and on other grids, they do what they always do.
     */
    const canMark = () => grid().markCounterId !== undefined
    const marksWithKey = (code: string) => canMark() && marksTile(bindings(), { type: 'key', code })
    const marksWithButton = (button: number) =>
        canMark() && button !== MOUSE_BUTTON.main && marksTile(bindings(), { type: 'mouseButton', button })

    /**
     * A finger's long press is a right click: on a grid that marks with it, it marks the tile, which its
     * tap does not then pick. Anywhere else, a tile is a button as it was.
     */
    const touch = createTouchTracker({
        accepts: event => marksWithButton(MOUSE_BUTTON.secondary) && tileAt(event.target) !== null,
        onLongPress: target => {
            const number = tileAt(target)

            if (number !== null) {
                dependencies.mark(number)
            }
        },
    }, dependencies.touchSurroundings)

    onScopeDispose(touch.dispose)

    const focused = ref(1)

    function moveFocusTo(number: number) {
        focused.value = Math.min(Math.max(number, 1), items().length)
        dependencies.focusTile(focused.value)
    }

    /** The tiles where the grid's columns and rows put them, a tile wide and high, for the arrows to move over. */
    function tileBoxes() {
        const columns = grid().columns

        return items().map((_item, index) => ({ left: index % columns, top: Math.floor(index / columns), width: 1, height: 1 }))
    }

    function pressKey(press: GridKeyPress): KeyUse {
        const direction = ARROW_DIRECTIONS[press.code]

        if (direction !== undefined) {
            moveFocusTo(boxToward(tileBoxes(), focused.value - 1, direction) + 1)
        } else if (press.key === 'Enter' || press.key === ' ') {
            if (!press.isRepeat) {
                dependencies.pick(focused.value)
            }
        } else if (marksWithKey(press.code)) {
            dependencies.mark(focused.value)
        } else if (press.key !== 'Escape') {
            return 'unused'
        }
        // Escape goes on to the player's own keys.
        return press.key === 'Escape' ? 'used' : 'kept'
    }

    // The tiles take their own keys while they have the focus. Elsewhere on the page, as after a click beside them, an
    // arrow gives the focus back to the tile the keyboard was on.
    onScopeDispose(dependencies.page.listenToInputs({
        pressKey: press => {
            const isArrow = ARROW_DIRECTIONS[press.code] !== undefined && dependencies.takesKeys()

            if (isArrow) {
                moveFocusTo(focused.value)
            }
            return isArrow
        },
        pressButton: () => false,
        releaseButton: () => false,
    }))

    function onTileButton(event: MouseEvent, number: number | null): boolean {
        // Android's menu event after a long press: the touch tracker marked already, on every device alike.
        if (event.type === 'contextmenu' && touch.isFromTouch(event)) {
            return true
        }

        if (!marksWithButton(event.button)) {
            return false
        }

        // The right button marks with its menu event, the others as they are let go of.
        if (number !== null && event.type === (event.button === MOUSE_BUTTON.secondary ? 'contextmenu' : 'mouseup')) {
            dependencies.mark(number)
        }
        return true
    }

    function onAreaButton(event: MouseEvent): boolean {
        if (tileAt(event.target) !== null || !canMark()) {
            return false
        }
        return event.type === 'contextmenu' || marksWithButton(event.button)
    }

    const tileSize = computed(() => gridTileSize(dependencies.area(), grid()))

    function tileLabel(number: number, item: string): string {
        const messages = dependencies.messages()

        return item === '' ? messages.formatCount(number) : messages.player.gridTile({ number, item })
    }

    return {
        tiles: computed(() => items().map((item, index) => {
            const characterId = grid().characterId

            return {
                number: index + 1,
                item,
                label: tileLabel(index + 1, item),
                url: characterId === null || item === '' ? null : dependencies.catalog().expressionUrlByName(characterId, item),
            }
        })),
        tileSize,
        gap: computed(() => gridGap(grid())),
        isEdgeToEdge: computed(() => grid().edgeToEdge === true),
        fontSize: computed(() => Math.max(10, Math.floor(tileSize.value / 3))),
        focused: readonly(focused),
        moveFocusTo,
        onTileFocus: number => {
            focused.value = number
        },
        pressKey,
        onTileClick: number => {
            if (!touch.swallowsClick()) {
                dependencies.pick(number)
            }
        },
        onTileButton,
        onAreaButton,
        onPointerDown: event => touch.onPointerDown(event),
        onPointerMove: event => touch.onPointerMove(event),
        onPointerUp: event => touch.onPointerUp(event),
        onPointerCancel: event => touch.onPointerCancel(event),
    }
}
