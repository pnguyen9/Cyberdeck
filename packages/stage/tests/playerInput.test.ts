import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { DEFAULT_BINDINGS, MOUSE_BUTTON } from '../src/input/bindings'
import {
    MINIMUM_CLICK_INTERVAL_MILLISECONDS,
    MINIMUM_WHEEL_INTERVAL_MILLISECONDS,
    usePlayerInput,
    type KeyPress,
    type PlayerInputCommands,
    type PlayerInputState,
} from '../src/input/usePlayerInput'
import { usePanels } from '../src/player/usePanels'

/** The moment the player starts listening, on the test's clock. */
const LISTENING_SINCE = 1000

/** An input presenter over the default bindings, with what the player shows set by the test and the commands it gives recorded. */
function playerInput(
    shown: Partial<Record<keyof PlayerInputState, boolean>> = {},
    isWalking = false,
    place: { hasMenu?: boolean; hasTargets?: boolean; isOnStreet?: boolean } = {},
) {
    const flags: Record<keyof PlayerInputState, boolean> = {
        isConfirmingNewGame: false,
        isHudShown: true,
        isViewUnderWay: false,
        isVideoPlaying: false,
        isTitleCardShown: false,
        isSkipping: false,
        isJournalOffered: true,
        isRoutesOffered: true,
        isMapOffered: true,
        isPartyOffered: false,
        isAtEnd: false,
        canCancel: false,
        isChoiceShown: false,
        ...shown,
    }
    const given: string[] = []
    const record = (name: string) => () => {
        given.push(name)
    }
    const commands: PlayerInputCommands = {
        advance: record('advance'),
        goBack: record('goBack'),
        toggleAuto: record('toggleAuto'),
        takeOverFromAuto: record('takeOverFromAuto'),
        toggleSkipping: record('toggleSkipping'),
        stopSkipping: record('stopSkipping'),
        dismissTitleCard: record('dismissTitleCard'),
        endVideo: record('endVideo'),
        toggleMenu: record('toggleMenu'),
        openLog: record('openLog'),
        openSlots: mode => given.push(`openSlots:${mode}`),
        openRoutes: record('openRoutes'),
        openMap: record('openMap'),
        checkParty: record('checkParty'),
        toggleFullscreen: record('toggleFullscreen'),
        leave: record('leave'),
        cancelNewGame: record('cancelNewGame'),
        cancelChoice: record('cancelChoice'),
    }
    const state: PlayerInputState = {
        isConfirmingNewGame: () => flags.isConfirmingNewGame,
        isHudShown: () => flags.isHudShown,
        isViewUnderWay: () => flags.isViewUnderWay,
        isVideoPlaying: () => flags.isVideoPlaying,
        isTitleCardShown: () => flags.isTitleCardShown,
        isSkipping: () => flags.isSkipping,
        isJournalOffered: () => flags.isJournalOffered,
        isRoutesOffered: () => flags.isRoutesOffered,
        isMapOffered: () => flags.isMapOffered,
        isPartyOffered: () => flags.isPartyOffered,
        isAtEnd: () => flags.isAtEnd,
        canCancel: () => flags.canCancel,
        isChoiceShown: () => flags.isChoiceShown,
    }
    const panels = usePanels()
    const { openPanel } = panels
    const isTextHidden = ref(false)
    const input = usePlayerInput({
        clock: { now: () => LISTENING_SINCE },
        bindings: () => DEFAULT_BINDINGS,
        panels,
        isTextHidden,
        state,
        commands,
        walk: {
            isWalking: () => isWalking,
            hold: command => given.push(`hold:${command}`),
            release: command => given.push(`release:${command}`),
            press: command => given.push(`press:${command}`),
            hasMenu: () => place.hasMenu === true,
            openMenu: record('openMenu'),
            isOnStreet: () => place.isOnStreet === true,
            goIn: record('goIn'),
        },
        targets: {
            isShown: () => place.hasTargets === true,
            move: direction => given.push(`move:${direction}`),
            pick: record('pick'),
        },
    })

    input.startListening()
    /** The commands given, apart from auto mode taken over, which most inputs do first. */
    const actions = () => given.filter(name => name !== 'takeOverFromAuto')

    return { input, flags, given, actions, panels, openPanel, isTextHidden }
}

function key(code: string, press: Partial<KeyPress> = {}): KeyPress {
    return { code, timeStamp: LISTENING_SINCE + 1, isRepeat: false, isPlain: true, focus: 'other', ...press }
}

describe('actions', () => {
    it('hides no text under a walk\'s or a street\'s framed view, which it covers none of', () => {
        const { input, isTextHidden } = playerInput({ isViewUnderWay: true })

        input.perform('hideText')
        expect(isTextHidden.value).toBe(false)
    })

    it('moves on, taking over from auto mode first', () => {
        const { input, given } = playerInput()

        input.perform('advance')
        expect(given).toEqual(['takeOverFromAuto', 'advance'])
    })

    it('toggles auto mode without taking over from it', () => {
        const { input, given } = playerInput()

        input.perform('auto')
        expect(given).toEqual(['toggleAuto'])
    })

    it('waits for the answer while the end screen asks about a new game', () => {
        const { input, given } = playerInput({ isConfirmingNewGame: true })

        input.perform('advance')
        input.perform('auto')
        expect(given).toEqual([])
    })

    it('folds the menu while it shows, or shows the hidden text, never taking over from auto mode', () => {
        const { input, given, isTextHidden, flags } = playerInput()

        input.perform('foldMenu')
        expect(given).toEqual(['toggleMenu'])
        isTextHidden.value = true
        input.perform('foldMenu')
        expect(isTextHidden.value).toBe(false)
        flags.isHudShown = false
        input.perform('foldMenu')
        expect(given).toEqual(['toggleMenu'])
    })

    it('passes a video by moving on, skipping or hiding the text, while going back still works over it', () => {
        const { input, actions } = playerInput({ isVideoPlaying: true })

        input.perform('advance')
        input.perform('skip')
        input.perform('hideText')
        input.perform('back')
        expect(actions()).toEqual(['endVideo', 'endVideo', 'endVideo', 'goBack'])
    })

    it('shows the hidden text again on any input but full screen', () => {
        const { input, actions, isTextHidden } = playerInput()

        input.perform('hideText')
        expect(isTextHidden.value).toBe(true)
        input.perform('fullscreen')
        expect(isTextHidden.value).toBe(true)
        input.perform('advance')
        expect(isTextHidden.value).toBe(false)
        expect(actions()).toEqual(['toggleFullscreen'])
    })

    it('passes a title card by moving on, while skipping waits for the text', () => {
        const { input, actions } = playerInput({ isTitleCardShown: true })

        input.perform('skip')
        input.perform('advance')
        expect(actions()).toEqual(['dismissTitleCard'])
    })

    it('stops skipping on any input but skip, which toggles it', () => {
        const { input, actions } = playerInput({ isSkipping: true })

        input.perform('advance')
        input.perform('skip')
        expect(actions()).toEqual(['stopSkipping', 'toggleSkipping'])
    })

    it('opens the journal, the routes, the dungeon map and saving only where they are offered', () => {
        const { input, actions, openPanel, flags } = playerInput({ isJournalOffered: false, isRoutesOffered: false, isMapOffered: false, isAtEnd: true })

        input.perform('journal')
        input.perform('routes')
        input.perform('map')
        input.perform('save')
        input.perform('load')
        expect(openPanel.value).toBe('none')
        expect(actions()).toEqual(['openSlots:load'])
        flags.isJournalOffered = true
        input.perform('journal')
        expect(openPanel.value).toBe('journal')
    })

    it('opens the settings, the log, the routes, the dungeon map, and leaves', () => {
        const { input, actions, openPanel } = playerInput()

        input.perform('settings')
        expect(openPanel.value).toBe('settings')
        input.perform('log')
        input.perform('routes')
        input.perform('map')
        input.perform('save')
        input.perform('leave')
        expect(actions()).toEqual(['openLog', 'openRoutes', 'openMap', 'openSlots:save', 'leave'])
    })

    it('opens the routes over the dungeon map by their key, and closes the map by its own', () => {
        const { input, actions, panels, openPanel, flags } = playerInput()
        const press = (code: string) => input.pressKey(key(code))

        input.startListening()
        panels.open('map')
        press('KeyR')
        expect(actions()).toEqual(['openRoutes'])
        flags.isRoutesOffered = false
        press('KeyR')
        expect(actions()).toEqual(['openRoutes'])
        press('KeyM')
        expect(openPanel.value).toBe('none')
    })

    it('checks the party only where it is offered, and closes its cards by its key, Escape or going back', () => {
        const { input, actions, panels, openPanel, flags } = playerInput()

        input.perform('party')
        expect(actions()).toEqual([])
        flags.isPartyOffered = true
        expect(input.pressKey(key('KeyP'))).toBe(true)
        expect(actions()).toEqual(['checkParty'])

        for (const code of ['KeyP', 'Escape', 'Backspace']) {
            panels.open('party')
            expect(input.pressKey(key(code))).toBe(true)
            expect(openPanel.value).toBe('none')
        }
    })

    it('keeps the party’s cards open under an arrow, bound to going back or not', () => {
        const { input, panels, openPanel } = playerInput()

        panels.open('party')

        for (const code of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
            expect(input.pressKey(key(code))).toBe(false)
            expect(openPanel.value).toBe('party')
        }
    })
})

describe('keys', () => {
    it('does what a key is bound to, and takes it', () => {
        const { input, actions } = playerInput()

        expect(input.pressKey(key('Space'))).toBe(true)
        expect(input.pressKey(key('KeyQ'))).toBe(false)
        expect(actions()).toEqual(['advance'])
    })

    it('leaves alone a key pressed before it listened, and one with Ctrl held', () => {
        const { input, given } = playerInput()

        expect(input.pressKey(key('Space', { timeStamp: LISTENING_SINCE - 1 }))).toBe(false)
        expect(input.pressKey(key('Space', { isPlain: false }))).toBe(false)
        expect(given).toEqual([])
    })

    it('leaves a text field its keys, Escape but', () => {
        const { input, actions } = playerInput()

        expect(input.pressKey(key('Space', { focus: 'textField' }))).toBe(false)
        expect(input.pressKey(key('Escape', { focus: 'textField' }))).toBe(true)
        expect(actions()).toEqual(['leave'])
    })

    it('leaves a button its Space and Enter, other keys still working', () => {
        const { input, actions } = playerInput()

        expect(input.pressKey(key('Enter', { focus: 'button' }))).toBe(false)
        expect(input.pressKey(key('ArrowRight', { focus: 'button' }))).toBe(true)
        expect(actions()).toEqual(['advance'])
    })

    it('repeats moving on and going back only, a held panel key taken but doing nothing', () => {
        const { input, actions, openPanel } = playerInput()

        expect(input.pressKey(key('Space', { isRepeat: true }))).toBe(true)
        expect(input.pressKey(key('KeyO', { isRepeat: true }))).toBe(true)
        expect(openPanel.value).toBe('none')
        expect(actions()).toEqual(['advance'])
    })

    it('answers the new game question with Escape, other keys waiting', () => {
        const { input, given } = playerInput({ isConfirmingNewGame: true })

        expect(input.pressKey(key('Space'))).toBe(false)
        expect(input.pressKey(key('Escape'))).toBe(true)
        expect(given).toEqual(['cancelNewGame'])
    })

    it('closes an open panel with Escape or its own key, other keys left to it', () => {
        const { input, given, panels, openPanel } = playerInput()

        panels.open('settings')
        expect(input.pressKey(key('Space'))).toBe(false)
        expect(input.pressKey(key('KeyO'))).toBe(true)
        expect(openPanel.value).toBe('none')
        panels.open('log')
        expect(input.pressKey(key('Escape'))).toBe(true)
        expect(openPanel.value).toBe('none')
        expect(given).toEqual([])
    })
})

describe('mouse, wheel and touch', () => {
    it('clicks once for a bounce, again after the interval', () => {
        const { input, actions } = playerInput()

        input.click({ button: MOUSE_BUTTON.main, timeStamp: 2000, followsGesture: false })
        input.click({ button: MOUSE_BUTTON.main, timeStamp: 2000 + MINIMUM_CLICK_INTERVAL_MILLISECONDS - 1, followsGesture: false })
        input.click({ button: MOUSE_BUTTON.main, timeStamp: 2000 + 2 * MINIMUM_CLICK_INTERVAL_MILLISECONDS, followsGesture: false })
        expect(actions()).toEqual(['advance', 'advance'])
    })

    it('does what a click over the stage does, but after a gesture or for a bounce of any click', () => {
        const { input, actions } = playerInput()
        const done: string[] = []
        const clickAt = (timeStamp: number, followsGesture = false) => ({ button: MOUSE_BUTTON.main, timeStamp, followsGesture })

        input.clickOver(clickAt(2000, true), () => done.push('after a gesture'))
        input.clickOver(clickAt(3000), () => done.push('open'))
        input.clickOver(clickAt(3001), () => done.push('bounce'))
        input.click(clickAt(3002))
        input.clickOver(clickAt(4000), () => done.push('close'))
        expect([done, actions()]).toEqual([['open', 'close'], []])
    })

    it('ignores the click after a gesture and clicks under a panel', () => {
        const { input, given, panels } = playerInput()

        input.click({ button: MOUSE_BUTTON.main, timeStamp: 2000, followsGesture: true })
        panels.open('log')
        input.click({ button: MOUSE_BUTTON.main, timeStamp: 3000, followsGesture: false })
        expect(given).toEqual([])
    })

    it('takes the side buttons on press, and does their action on release', () => {
        const { input, actions } = playerInput()

        expect(input.pressButton(MOUSE_BUTTON.back)).toBe(true)
        expect(input.pressButton(MOUSE_BUTTON.main)).toBe(false)
        expect(actions()).toEqual([])
        expect(input.releaseButton(MOUSE_BUTTON.main)).toBe(false)
        expect(input.releaseButton(MOUSE_BUTTON.back)).toBe(true)
        expect(actions()).toEqual(['goBack'])
    })

    it('does the right button on its menu, unless a finger sent it, and on a long press', () => {
        const { input, isTextHidden } = playerInput()

        input.openContextMenu(true)
        expect(isTextHidden.value).toBe(false)
        input.openContextMenu(false)
        expect(isTextHidden.value).toBe(true)
        input.longPress()
        expect(isTextHidden.value).toBe(false)
    })

    it('goes back on a swipe to the right, moves on on one to the left, unless a panel is open', () => {
        const { input, actions, panels } = playerInput()

        input.swipe('swipeRight')
        input.swipe('swipeLeft')
        panels.open('journal')
        input.swipe('swipeLeft')
        expect(actions()).toEqual(['goBack', 'advance'])
    })

    it('moves the party by the arrows during a walk, held until released, the keyboard’s own repeats taken and left', () => {
        const { input, actions } = playerInput({}, true)

        expect(input.pressKey(key('ArrowUp'))).toBe(true)
        expect(input.pressKey(key('ArrowUp', { isRepeat: true }))).toBe(true)
        input.releaseKey('ArrowUp')
        expect(input.pressKey(key('ArrowLeft'))).toBe(true)
        expect(input.pressKey(key('ArrowRight'))).toBe(true)
        expect(input.pressKey(key('ArrowDown'))).toBe(true)
        input.releaseKey(null)
        expect(actions()).toEqual([
            'hold:forward',
            'release:forward',
            'hold:turnLeft',
            'hold:turnRight',
            'hold:back',
            'release:forward',
            'release:back',
            'release:turnLeft',
            'release:turnRight',
        ])
    })

    it('leaves the arrows to going back and on outside a walk and a choice, and to a panel open over one', () => {
        const outside = playerInput()

        outside.input.pressKey(key('ArrowLeft'))
        expect(outside.actions()).toEqual(['goBack'])
        const atChoice = playerInput({ isChoiceShown: true })

        expect(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map(code => atChoice.input.pressKey(key(code)))).toEqual([true, true, true, true])
        expect(atChoice.actions()).toEqual([])
        atChoice.panels.open('journal')
        expect(atChoice.input.pressKey(key('ArrowLeft'))).toBe(false)
        const underPanel = playerInput({}, true)

        underPanel.panels.open('journal')
        expect(underPanel.input.pressKey(key('ArrowUp'))).toBe(false)
        expect(underPanel.actions()).toEqual([])
    })

    it('steps and turns by swipes during a walk', () => {
        const { input, actions } = playerInput({}, true)

        input.swipe('swipeUp')
        input.swipe('swipeDown')
        input.swipe('swipeLeft')
        input.swipe('swipeRight')
        expect(actions()).toEqual(['press:forward', 'press:back', 'press:turnLeft', 'press:turnRight'])
    })

    it('takes one wheel step per interval, none under a panel', () => {
        const { input, actions, panels } = playerInput()

        input.turnWheel(100, 2000)
        input.turnWheel(100, 2000 + MINIMUM_WHEEL_INTERVAL_MILLISECONDS - 1)
        input.turnWheel(-100, 2000 + MINIMUM_WHEEL_INTERVAL_MILLISECONDS)
        panels.open('settings')
        input.turnWheel(100, 5000)
        expect(actions()).toEqual(['advance', 'goBack'])
    })
})

describe('choices that back out, cards to pick and a walk\'s menu', () => {
    it('backs out with Escape, the right button and a two-finger tap, where a choice can; else they do what they usually do', () => {
        const { input, actions, flags } = playerInput({ canCancel: true })

        input.pressKey(key('Escape'))
        input.pressKey(key('Escape', { isRepeat: true }))
        input.openContextMenu(false)
        input.twoFingerTap()
        expect(actions()).toEqual(['cancelChoice', 'cancelChoice', 'cancelChoice'])
        flags.canCancel = false
        input.twoFingerTap()
        input.pressKey(key('Escape'))
        expect(actions()).toEqual(['cancelChoice', 'cancelChoice', 'cancelChoice', 'leave'])
    })

    it('asks to leave by Escape at a choice that cannot back out, once however long it is held', () => {
        const { input, actions, flags } = playerInput({ canCancel: true })

        input.pressKey(key('Escape'))
        expect(actions()).toEqual(['cancelChoice'])
        flags.canCancel = false
        expect(input.pressKey(key('Escape'))).toBe(true)
        expect(input.pressKey(key('Escape', { isRepeat: true }))).toBe(true)
        expect(actions()).toEqual(['cancelChoice', 'leave'])
    })

    it('moves over the cards with the arrows and picks with Enter, a focused button keeping its Enter', () => {
        const { input, actions } = playerInput({}, false, { hasTargets: true })

        input.pressKey(key('ArrowLeft'))
        input.pressKey(key('ArrowDown'))
        input.pressKey(key('Enter'))
        input.pressKey(key('Enter', { isRepeat: true }))
        expect(input.pressKey(key('Enter', { focus: 'button' }))).toBe(false)
        expect(actions()).toEqual(['move:left', 'move:down', 'pick'])
    })

    it('moves over the cards from a focused button, the one backing out included, never going back', () => {
        const { input, actions } = playerInput({ isChoiceShown: true }, false, { hasTargets: true })

        expect(input.pressKey(key('ArrowRight', { focus: 'button' }))).toBe(true)
        expect(input.pressKey(key('ArrowLeft', { focus: 'button' }))).toBe(true)
        expect(input.pressKey(key('Enter', { focus: 'button' }))).toBe(false)
        expect(actions()).toEqual(['move:right', 'move:left'])
    })

    it('goes into a street\'s building with Enter alone, once per press, a focused button keeping its Enter', () => {
        const { input, actions } = playerInput({}, true, { isOnStreet: true })

        expect(input.pressKey(key('Enter'))).toBe(true)
        expect(input.pressKey(key('NumpadEnter', { isRepeat: true }))).toBe(true)
        expect(input.pressKey(key('Enter', { focus: 'button' }))).toBe(false)
        input.pressKey(key('Space'))
        input.pressKey(key('ArrowUp'))
        expect(actions()).toEqual(['goIn', 'advance', 'hold:forward'])
    })

    it('opens a walk\'s menu with its own key only, Enter and Space moving on as anywhere, and only where the walk has one', () => {
        const withMenu = playerInput({}, true, { hasMenu: true })

        withMenu.input.pressKey(key('Enter'))
        withMenu.input.pressKey(key('Space'))
        withMenu.input.pressKey(key('KeyE'))
        withMenu.input.pressKey(key('ArrowUp'))
        expect(withMenu.actions()).toEqual(['advance', 'advance', 'openMenu', 'hold:forward'])

        const withoutMenu = playerInput({}, true)

        withoutMenu.input.pressKey(key('Enter'))
        expect(withoutMenu.actions()).toEqual(['advance'])
    })
})
