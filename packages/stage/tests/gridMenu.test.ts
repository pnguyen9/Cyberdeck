import { afterEach, describe, expect, it } from 'vitest'
import type { StageCatalog, StoredGrid } from '@cyberdeck/core'
import { ref } from 'vue'
import { messagesIn } from '../src/i18n/messages'
import { DEFAULT_BINDINGS, MOUSE_BUTTON } from '../src/input/bindings'
import type { PageInputs } from '../src/input/playerPage'
import { LONG_PRESS_MILLISECONDS } from '../src/input/touchGestures'
import { createSwallowedClicks } from '../src/input/touchTracker'
import { useGridMenu } from '../src/player/useGridMenu'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'

afterEach(stopScopes)

/** A tile's element, which the view finds the number of, and an element outside the tiles. */
const TILE_TWO = { tile: 2 } as unknown as EventTarget
const OUTSIDE = { tile: null } as unknown as EventTarget

/** A catalog whose expressions are named after their character. */
const CATALOG = { expressionUrlByName: (characterId: string, name: string) => `${characterId}/${name}.png` } as unknown as StageCatalog

function gridOf(fields: Partial<StoredGrid> = {}): StoredGrid {
    return { type: 'grid', id: 'grid', counterId: 'Pick', columns: 3, rows: 2, listId: 'list', characterId: null, ...fields }
}

/** A grid's menu over fake timers, with the tiles the view was asked to focus and what it told. */
function menuOver(grid: StoredGrid, items: readonly string[] = ['', '', '', '', '', '']) {
    const timers = createFakeTimers()
    const focusedTiles: number[] = []
    const told: string[] = []
    const listening: PageInputs[] = []
    const takesKeys = ref(true)
    const menu = inScope(() => useGridMenu({
        grid: () => grid,
        items: () => items,
        catalog: () => CATALOG,
        bindings: () => DEFAULT_BINDINGS,
        area: () => ({ width: 320, height: 210 }),
        touchSurroundings: { scheduler: timers.scheduler, clicks: createSwallowedClicks(timers.clock) },
        tileAt: target => (target as unknown as { tile: number | null }).tile,
        focusTile: number => focusedTiles.push(number),
        page: {
            listenToInputs: inputs => {
                listening.push(inputs)
                return () => listening.splice(listening.indexOf(inputs), 1)
            },
        },
        takesKeys: () => takesKeys.value,
        pick: number => told.push(`pick ${String(number)}`),
        mark: number => told.push(`mark ${String(number)}`),
        messages: () => messagesIn('en'),
    }))

    return { timers, menu, focusedTiles, told, listening, takesKeys }
}

/** The fields of a mouse event the grid reads, landing between tiles unless told. */
function mouse(type: string, button: number, timeStamp = 5000, target: EventTarget = OUTSIDE): MouseEvent {
    return { type, button, timeStamp, target } as unknown as MouseEvent
}

function finger(timeStamp: number, target: EventTarget): PointerEvent {
    return { pointerType: 'touch', pointerId: 1, isPrimary: true, clientX: 10, clientY: 10, timeStamp, target } as unknown as PointerEvent
}

describe('a grid\'s tiles', () => {
    it('show the picture their list names, or their value, each labelled with its number', () => {
        const { menu } = menuOver(gridOf({ characterId: 'Cat' }), ['Calm', ''])

        expect(menu.tiles.value).toEqual([
            { number: 1, item: 'Calm', label: '1: Calm', url: 'Cat/Calm.png' },
            { number: 2, item: '', label: '2', url: null },
        ])
        expect([menu.tileSize.value, menu.gap.value, menu.isEdgeToEdge.value]).toEqual([102, 6, false])
    })

    it('touch on a grid edge to edge, as large as the area allows without the gaps', () => {
        const { menu } = menuOver(gridOf({ edgeToEdge: true }))

        expect([menu.tileSize.value, menu.gap.value, menu.isEdgeToEdge.value]).toEqual([105, 0, true])
    })
})

describe('the keyboard on a grid', () => {
    it('moves from tile to tile with the arrows, around a row or a column at its end, and keeps them from the story', () => {
        const { menu, focusedTiles } = menuOver(gridOf())
        const press = (code: string) => menu.pressKey({ key: code, code, isRepeat: false })

        menu.moveFocusTo(5)
        expect(press('ArrowUp')).toBe('kept')
        expect(menu.focused.value).toBe(2)

        for (const code of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowRight']) {
            press(code)
        }
        expect(focusedTiles).toEqual([5, 2, 1, 3, 2, 5, 2, 3])
    })

    it('brings the focus back to its tile with an arrow pressed away from the tiles, but under a panel, until the scope ends', () => {
        const { menu, focusedTiles, listening, takesKeys } = menuOver(gridOf())
        const press = (code: string) => listening[0]?.pressKey({ code, timeStamp: 0, isRepeat: false, isPlain: true, focus: 'other' })

        menu.moveFocusTo(4)
        expect([press('ArrowLeft'), press('Enter')]).toEqual([true, false])
        takesKeys.value = false
        expect(press('ArrowLeft')).toBe(false)
        expect(focusedTiles).toEqual([4, 4])
        stopScopes()
        expect(listening).toEqual([])
    })

    it('picks with Enter or Space, and marks with F on a grid that marks', () => {
        const marking = menuOver(gridOf({ markCounterId: 'Flag' }))

        marking.menu.onTileFocus(3)
        marking.menu.pressKey({ key: 'Enter', code: 'Enter', isRepeat: false })
        marking.menu.pressKey({ key: ' ', code: 'Space', isRepeat: false })
        expect(marking.menu.pressKey({ key: 'f', code: 'KeyF', isRepeat: false })).toBe('kept')
        expect(marking.told).toEqual(['pick 3', 'pick 3', 'mark 3'])

        const picking = menuOver(gridOf())

        expect(picking.menu.pressKey({ key: 'f', code: 'KeyF', isRepeat: false })).toBe('unused')
        expect(picking.told).toEqual([])
    })

    it('picks nothing with Enter or Space held down, repeating, their default still cancelled', () => {
        const { menu, told } = menuOver(gridOf())

        expect(menu.pressKey({ key: 'Enter', code: 'Enter', isRepeat: true })).toBe('kept')
        expect(menu.pressKey({ key: ' ', code: 'Space', isRepeat: true })).toBe('kept')
        expect(told).toEqual([])
    })

    it('leaves Escape to the player\'s keys, its default cancelled', () => {
        const { menu } = menuOver(gridOf())

        expect(menu.pressKey({ key: 'Escape', code: 'Escape', isRepeat: false })).toBe('used')
    })
})

describe('the mouse on a grid', () => {
    it('picks with a click, and leaves the right button to the player on a grid that does not mark', () => {
        const { menu, told } = menuOver(gridOf())

        menu.onTileClick(4)
        expect(menu.onTileButton(mouse('contextmenu', MOUSE_BUTTON.secondary), 4)).toBe(false)
        expect(told).toEqual(['pick 4'])
    })

    it('marks with the right button\'s menu event on a grid that marks, taking its press and release too', () => {
        const { menu, told } = menuOver(gridOf({ markCounterId: 'Flag' }))

        expect(menu.onTileButton(mouse('mousedown', MOUSE_BUTTON.secondary), null)).toBe(true)
        expect(menu.onTileButton(mouse('mouseup', MOUSE_BUTTON.secondary), 4)).toBe(true)
        expect(told).toEqual([])
        expect(menu.onTileButton(mouse('contextmenu', MOUSE_BUTTON.secondary), 4)).toBe(true)
        expect(menu.onTileButton(mouse('mouseup', MOUSE_BUTTON.main), 4)).toBe(false)
        expect(told).toEqual(['mark 4'])
    })

    it('swallows the right button between the tiles of a grid that marks, marking nothing', () => {
        const { menu, told } = menuOver(gridOf({ markCounterId: 'Flag' }))

        expect(['mousedown', 'mouseup', 'contextmenu'].map(type => menu.onAreaButton(mouse(type, MOUSE_BUTTON.secondary)))).toEqual([true, true, true])
        expect(menu.onAreaButton(mouse('mouseup', MOUSE_BUTTON.main))).toBe(false)
        expect(told).toEqual([])
    })

    it('leaves the tiles to their own handling, and the space between the tiles of a grid that does not mark to the player', () => {
        const marking = menuOver(gridOf({ markCounterId: 'Flag' }))
        const picking = menuOver(gridOf())

        expect([
            marking.menu.onAreaButton(mouse('contextmenu', MOUSE_BUTTON.secondary, 5000, TILE_TWO)),
            picking.menu.onAreaButton(mouse('contextmenu', MOUSE_BUTTON.secondary)),
        ]).toEqual([false, false])
    })
})

describe('a finger on a grid', () => {
    it('marks a tile with a long press on a grid that marks, and its tap after does not pick', async () => {
        const { timers, menu, told } = menuOver(gridOf({ markCounterId: 'Flag' }))

        menu.onPointerDown(finger(0, TILE_TWO))
        await timers.pass(LONG_PRESS_MILLISECONDS)
        menu.onPointerUp(finger(LONG_PRESS_MILLISECONDS + 100, TILE_TWO))
        expect(menu.onTileButton(mouse('contextmenu', MOUSE_BUTTON.secondary, LONG_PRESS_MILLISECONDS + 150), 2)).toBe(true)
        menu.onTileClick(2)
        expect(told).toEqual(['mark 2'])
    })

    it('does nothing of a long press outside the tiles, or on a grid that does not mark', async () => {
        const marking = menuOver(gridOf({ markCounterId: 'Flag' }))

        marking.menu.onPointerDown(finger(0, OUTSIDE))
        await marking.timers.pass(LONG_PRESS_MILLISECONDS)

        const picking = menuOver(gridOf())

        picking.menu.onPointerDown(finger(0, TILE_TWO))
        await picking.timers.pass(LONG_PRESS_MILLISECONDS)
        expect([...marking.told, ...picking.told]).toEqual([])
    })
})
