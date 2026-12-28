import type { Ref } from 'vue'
import type { WalkCommand } from '@cyberdeck/core'
import { ARROW_DIRECTIONS, type Direction } from './arrowNavigation'
import { actionForKey, actionForMouseButton, actionForWheel, MOUSE_BUTTON, type Bindings, type PlayerAction } from './bindings'
import { BUTTON_KEYS, ENTERING_KEYS } from './keyUse'
import { actionForSwipe, type SwipeGesture } from './touchGestures'
import type { Clock } from '../ports/timers'

/** A worn mouse sends two clicks a few milliseconds apart. A deliberate second click takes longer. */
export const MINIMUM_CLICK_INTERVAL_MILLISECONDS = 150
/** Wheels and trackpads send bursts of events: one step at most per interval. */
export const MINIMUM_WHEEL_INTERVAL_MILLISECONDS = 250

/** The movement each walking action makes. */
const WALK_COMMANDS_BY_ACTION: Partial<Record<PlayerAction, WalkCommand>> = {
    walkForward: 'forward',
    walkBack: 'back',
    turnLeft: 'turnLeft',
    turnRight: 'turnRight',
}

/** During a walk, a swipe up steps forward, down steps back, and left or right turns that way. */
const SWIPED_COMMANDS: Readonly<Record<SwipeGesture, WalkCommand>> = {
    swipeUp: 'forward',
    swipeDown: 'back',
    swipeLeft: 'turnLeft',
    swipeRight: 'turnRight',
}

/** A key pressed. Times are on the injected clock, which is the clock of `Event.timeStamp`. */
export interface KeyPress {
    code: string
    timeStamp: number
    isRepeat: boolean
    /** Without Ctrl, Alt or ⌘, which make the key a shortcut of the browser's or the system's. */
    isPlain: boolean
    /** What has the focus: a text field keeps its letters and Space, a button its Space and Enter. */
    focus: 'textField' | 'button' | 'other'
}

/** A click on the stage, or a tap. */
export interface ScreenClick {
    button: number
    timeStamp: number
    /** The click a browser sends after a long press or a swipe, which already did their action. */
    followsGesture: boolean
}

/** What the player shows, which decides what an input does. */
export interface PlayerInputState {
    /** The end screen asks about a new game: inputs wait for the answer. */
    isConfirmingNewGame: () => boolean
    /** The text, choices and menu are shown. */
    isHudShown: () => boolean
    /** A walk's or a street's view is under way, framed over the text box, which covers none of it: hiding the text does nothing. */
    isViewUnderWay: () => boolean
    isVideoPlaying: () => boolean
    isTitleCardShown: () => boolean
    isSkipping: () => boolean
    isJournalOffered: () => boolean
    /** The routes explored may be opened: the application shows them, and a choice was reached. */
    isRoutesOffered: () => boolean
    /** The dungeon map may be opened: during a walk. */
    isMapOffered: () => boolean
    /** The party's cards may be checked full screen: during a walk, with a party. */
    isPartyOffered: () => boolean
    /** The story reached its end, where there is nothing left to save. */
    isAtEnd: () => boolean
    /** The choice shown has an option that backs out, `[cancel]`. */
    canCancel: () => boolean
    /**
     * A choice shows its options as buttons, a grid's tiles or cards, which the arrows move over: they never go back or
     * on there. Not a street, walked along with them.
     */
    isChoiceShown: () => boolean
}

/** What the player's actions do, beyond opening a panel or hiding the text. */
export interface PlayerInputCommands {
    advance: () => void
    goBack: () => void
    toggleAuto: () => void
    takeOverFromAuto: () => void
    toggleSkipping: () => void
    stopSkipping: () => void
    dismissTitleCard: () => void
    endVideo: () => void
    toggleMenu: () => void
    openLog: () => void
    openSlots: (mode: 'save' | 'load') => void
    openRoutes: () => void
    openMap: () => void
    checkParty: () => void
    toggleFullscreen: () => void
    /** Leaves the game, or asks first. */
    leave: () => void
    cancelNewGame: () => void
    /** Picks the option of the choice shown that backs out, `[cancel]`. */
    cancelChoice: () => void
}

/** The panels over the stage, as the player's inputs open, close and yield to them. */
export interface PanelsOverStage {
    /** The name of the panel open over the stage, `none` for the stage itself. */
    readonly openPanel: Readonly<Ref<string>>
    open: (panel: 'journal' | 'settings') => void
    close: () => void
}

/** The party walking a dungeon, which the walking keys and swipes move while a walk is shown. */
export interface WalkInputs {
    isWalking: () => boolean
    /** A movement key pressed down: it moves until released. */
    hold: (command: WalkCommand) => void
    release: (command: WalkCommand) => void
    /** A swipe: one move. */
    press: (command: WalkCommand) => void
    /** The walk shown has a menu, `[walk: …, menu Camp]`. */
    hasMenu: () => boolean
    openMenu: () => void
    /** A street shows: Enter goes into its building faced. */
    isOnStreet: () => boolean
    goIn: () => void
}

/** A choice picked on cards, `[choice: Target on foes]`, whose highlight the arrows move and Enter picks. */
export interface CardTargetInputs {
    isShown: () => boolean
    /** Moves the highlight, or the focus between the cards and the button backing out. */
    move: (direction: Direction) => void
    pick: () => void
}

export interface PlayerInputDependencies {
    clock: Clock
    bindings: () => Bindings
    /** The panel open takes the keyboard and the mouse. */
    panels: PanelsOverStage
    /** The text box and the menu hidden, to look at the picture. Any input shows them again. */
    isTextHidden: Ref<boolean>
    state: PlayerInputState
    commands: PlayerInputCommands
    walk: WalkInputs
    targets: CardTargetInputs
}

export interface PlayerInput {
    /** Does what an action asks, as what shows allows. */
    perform: (action: PlayerAction) => void
    /** From now on, keys are the player's: a key pressed before (that brought the player here) is not. */
    startListening: () => void
    /** Whether the key was taken: its default is then cancelled. */
    pressKey: (press: KeyPress) => boolean
    /** A key let go, or with null every key: a movement key held stops moving the party. */
    releaseKey: (code: string | null) => void
    click: (click: ScreenClick) => void
    clickOver: (click: ScreenClick, act: () => void) => void
    /** Whether the button pressed is a side one, whose default (browser history) is cancelled. */
    pressButton: (button: number) => boolean
    /**
     * Whether the button released is a side one, which is then handled here. Its default action is
     * cancelled.
     */
    releaseButton: (button: number) => boolean
    /**
     * The right button's menu event: it does what the right button is bound to. `isFromTouch`: the one
     * Android sends on a long press, which `longPress` already answered.
     */
    openContextMenu: (isFromTouch: boolean) => void
    /** A finger resting on the stage: what the right button is bound to. */
    longPress: () => void
    /**
     * A swipe to the right goes back, one to the left moves on, unless a panel is open. During a walk, a swipe up
     * steps forward, down steps back, and left or right turns that way.
     */
    swipe: (gesture: SwipeGesture) => void
    /** Two fingers tapping the stage: at a choice with an option that backs out, it picks it. */
    twoFingerTap: () => void
    turnWheel: (deltaY: number, timeStamp: number) => void
}

/**
 * Whether a key did what it does where the story stands, nothing covering the stage: backing out of a choice, moving
 * over or picking a card, an arrow at any other choice (whose menu or grid moves the focus itself), going into a
 * street's building, or opening a walk's menu. A focused button keeps its Enter and Space.
 */
function pressesPlacedKey(dependencies: PlayerInputDependencies, press: KeyPress): boolean {
    const { bindings, state, commands, walk, targets } = dependencies
    const isPressingButton = press.focus === 'button' && BUTTON_KEYS.has(press.code)
    const direction = ARROW_DIRECTIONS[press.code]
    const placedAction = (place: 'choice' | 'walk') => actionForKey(bindings(), press.code, place)
    const act = (action: () => void) => {
        if (!press.isRepeat) {
            action()
        }
        return true
    }

    if (state.canCancel() && placedAction('choice') === 'cancelChoice') {
        return act(commands.cancelChoice)
    }

    if (targets.isShown() && direction !== undefined) {
        targets.move(direction)
        return true
    }

    if (state.isChoiceShown() && direction !== undefined) {
        return true
    }

    if (targets.isShown() && BUTTON_KEYS.has(press.code) && !isPressingButton) {
        return act(targets.pick)
    }

    if (walk.isOnStreet() && ENTERING_KEYS.has(press.code) && !isPressingButton) {
        return act(walk.goIn)
    }
    return walk.hasMenu() && !isPressingButton && placedAction('walk') === 'walkMenu' && act(walk.openMenu)
}

/** A click does what its `act` does, but one following a gesture, or bouncing off the click before, wherever each landed. */
function clicksWithoutBounces(): PlayerInput['clickOver'] {
    let lastClickTime = Number.NEGATIVE_INFINITY

    return (screenClick, act) => {
        if (screenClick.followsGesture) {
            return
        }
        const isBounce = screenClick.timeStamp - lastClickTime < MINIMUM_CLICK_INTERVAL_MILLISECONDS

        lastClickTime = screenClick.timeStamp

        if (!isBounce) {
            act()
        }
    }
}

/**
 * The player's inputs: keys, mouse buttons, the wheel and touch gestures, each read through the
 * bindings as an action. What shows comes first: an open panel takes the keyboard and the mouse,
 * a video, hidden text, a title card or skipping take the input that ends them.
 */
export function usePlayerInput(dependencies: PlayerInputDependencies): PlayerInput {
    const { clock, bindings, panels, isTextHidden, state, commands, walk } = dependencies
    const { openPanel } = panels
    /** When the player started listening, on the clock of `Event.timeStamp`. */
    let listeningSince = Number.POSITIVE_INFINITY
    const clickOver = clicksWithoutBounces()
    let lastWheelTime = Number.NEGATIVE_INFINITY

    /**
     * Folding the menu changes what shows, not where the story stands: auto and skipping go on. Over a
     * video, a title card or the end screen, no menu shows to fold.
     */
    function foldMenu() {
        if (isTextHidden.value) {
            isTextHidden.value = false
        } else if (state.isHudShown()) {
            commands.toggleMenu()
        }
    }

    /** Whether what shows took the action: a video, hidden text, a title card, skipping. */
    function isTakenByWhatShows(action: PlayerAction): boolean {
        // A video is passed by moving on or by skipping. Going back, the menus and leaving still work
        // over it.
        if (state.isVideoPlaying() && (action === 'advance' || action === 'skip' || action === 'hideText')) {
            commands.endVideo()
            return true
        }

        if (isTextHidden.value && action !== 'fullscreen') {
            isTextHidden.value = false
            return true
        }

        // A title card is passed by moving on: the text after it starts, nothing more. Skipping waits for the text.
        if (state.isTitleCardShown() && (action === 'advance' || action === 'skip')) {
            if (action === 'advance') {
                commands.dismissTitleCard()
            }
            return true
        }

        if (action !== 'skip' && state.isSkipping()) {
            commands.stopSkipping()
            return true
        }
        return false
    }

    function carryOut(action: Exclude<PlayerAction, 'auto' | 'foldMenu'>) {
        switch (action) {
            case 'advance':
                commands.advance()
                break
            case 'back':
                commands.goBack()
                break
            case 'log':
                commands.openLog()
                break
            case 'journal':
                if (state.isJournalOffered()) {
                    panels.open('journal')
                }
                break
            case 'save':
            case 'load':
                // A game at its end has nothing left to save. An earlier save can still be loaded.
                if (action === 'load' || !state.isAtEnd()) {
                    commands.openSlots(action)
                }
                break
            case 'routes':
                if (state.isRoutesOffered()) {
                    commands.openRoutes()
                }
                break
            case 'map':
                if (state.isMapOffered()) {
                    commands.openMap()
                }
                break
            case 'party':
                if (state.isPartyOffered()) {
                    commands.checkParty()
                }
                break
            case 'skip':
                commands.toggleSkipping()
                break
            case 'hideText':
                isTextHidden.value = !state.isViewUnderWay()
                break
            case 'settings':
                panels.open('settings')
                break
            case 'fullscreen':
                commands.toggleFullscreen()
                break
            case 'leave':
                commands.leave()
                break
        }
    }

    function perform(action: PlayerAction) {
        if (state.isConfirmingNewGame()) {
            return
        }

        if (action === 'auto') {
            commands.toggleAuto()
            return
        }

        if (action === 'foldMenu') {
            foldMenu()
            return
        }
        commands.takeOverFromAuto()

        if (!isTakenByWhatShows(action)) {
            carryOut(action)
        }
    }

    /** The command of a movement key, while the party walks and nothing covers the walk. */
    function walkCommandOf(code: string): WalkCommand | null {
        const action = walk.isWalking() && isStageFree() ? actionForKey(bindings(), code, 'walk') : null

        return action === null ? null : WALK_COMMANDS_BY_ACTION[action] ?? null
    }

    /** Whether a movement key moved the party: the keyboard's own repeats are taken and left, the party keeping its own pace. */
    function pressesWalkKey(press: KeyPress): boolean {
        const command = walkCommandOf(press.code)

        if (command !== null && !press.isRepeat) {
            walk.hold(command)
        }
        return command !== null
    }

    /** Whether nothing covers the stage's own inputs: the HUD shown, no panel open, no new game asked about. */
    function isStageFree(): boolean {
        return state.isHudShown() && openPanel.value === 'none' && !state.isConfirmingNewGame()
    }

    function pressKey(press: KeyPress): boolean {
        // Typing a name is not playing, so letters and Space go to the name. Escape still does what it does.
        if (press.focus === 'textField' && press.code !== 'Escape') {
            return false
        }

        // A key that brought the player here (Enter on a card, the routes' key closing them) is not its own.
        if (press.timeStamp < listeningSince || !press.isPlain) {
            return false
        }

        if (pressesWalkKey(press) || (isStageFree() && pressesPlacedKey(dependencies, press))) {
            return true
        }
        const action = actionForKey(bindings(), press.code)

        if (action === null) {
            return false
        }

        // A key held down repeats moving on and going back only: a panel or a mode held would flicker.
        if (press.isRepeat && action !== 'advance' && action !== 'back') {
            return true
        }

        // While the end screen asks about a new game, Escape answers the question and other keys wait for it.
        if (state.isConfirmingNewGame()) {
            if (action === 'leave') {
                commands.cancelNewGame()
                return true
            }
            return false
        }

        // A panel takes the keyboard: Escape (or the key that opens it) closes it, its buttons do the rest. The party's
        // cards and a close-up, looks between moves, close going back too, but by an arrow: the arrows move among the cards.
        if (openPanel.value !== 'none') {
            const isGoingBack = action === 'back' && ARROW_DIRECTIONS[press.code] === undefined
            const isLook = openPanel.value === 'party' || openPanel.value === 'closeUp'

            if (action === 'leave' || action === openPanel.value || (isLook && isGoingBack)) {
                panels.close()
                return true
            }

            // The routes are a tab of the dungeon map, which their key opens too.
            if (action === 'routes' && openPanel.value === 'map' && state.isRoutesOffered()) {
                commands.openRoutes()
                return true
            }
            return false
        }
        const isActivatingButton = press.focus === 'button'
            && (press.code === 'Space' || press.code === 'Enter' || press.code === 'NumpadEnter')

        if (isActivatingButton) {
            return false
        }
        perform(action)
        return true
    }

    /** What a mouse button is bound to, done unless a panel is open: the left (a tap), the right (a long press), a side one. */
    function performMouseButton(button: number) {
        const action = actionForMouseButton(bindings(), button)

        if (isStageFree() && state.canCancel() && actionForMouseButton(bindings(), button, 'choice') === 'cancelChoice') {
            commands.cancelChoice()
            return
        }

        if (openPanel.value === 'none' && action !== null) {
            perform(action)
        }
    }

    function click(screenClick: ScreenClick) {
        if (screenClick.followsGesture || openPanel.value !== 'none') {
            return
        }
        clickOver(screenClick, () => performMouseButton(screenClick.button))
    }

    /** The side buttons of a mouse navigate the browser history, which would leave the game. */
    function isSideButton(button: number): boolean {
        return button === MOUSE_BUTTON.back || button === MOUSE_BUTTON.forward
    }

    function releaseButton(button: number): boolean {
        if (!isSideButton(button)) {
            return false
        }
        performMouseButton(button)
        return true
    }

    function openContextMenu(isFromTouch: boolean) {
        if (!isFromTouch) {
            performMouseButton(MOUSE_BUTTON.secondary)
        }
    }

    function swipe(gesture: SwipeGesture) {
        if (walk.isWalking() && openPanel.value === 'none') {
            walk.press(SWIPED_COMMANDS[gesture])
            return
        }
        const action = actionForSwipe(gesture)

        if (openPanel.value === 'none' && action !== null) {
            perform(action)
        }
    }

    function turnWheel(deltaY: number, timeStamp: number) {
        if (openPanel.value !== 'none') {
            return
        }
        const action = actionForWheel(bindings(), deltaY)

        if (action === null || timeStamp - lastWheelTime < MINIMUM_WHEEL_INTERVAL_MILLISECONDS) {
            return
        }
        lastWheelTime = timeStamp
        perform(action)
    }

    return {
        perform,
        startListening: () => {
            listeningSince = clock.now()
        },
        pressKey,
        releaseKey: code => {
            const action = code === null ? null : actionForKey(bindings(), code, 'walk')
            const released = code === null ? Object.values(WALK_COMMANDS_BY_ACTION) : [action === null ? undefined : WALK_COMMANDS_BY_ACTION[action]]

            released.forEach(command => {
                if (command !== undefined) {
                    walk.release(command)
                }
            })
        },
        click,
        clickOver,
        pressButton: isSideButton,
        releaseButton,
        openContextMenu,
        longPress: () => performMouseButton(MOUSE_BUTTON.secondary),
        swipe,
        twoFingerTap: () => {
            if (isStageFree() && state.canCancel()) {
                commands.cancelChoice()
            }
        },
        turnWheel,
    }
}
