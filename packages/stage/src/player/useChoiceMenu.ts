import type { StoredChoice, StoredChoiceOption } from '@cyberdeck/core'
import { computed, onScopeDispose, watch, type ComputedRef, type Ref } from 'vue'
import { ARROW_DIRECTIONS, boxToward, type Box } from '../input/arrowNavigation'
import { BUTTON_KEYS } from '../input/keyUse'
import type { KeyPress } from '../input/usePlayerInput'
import type { Scheduler } from '../ports/timers'
import type { PlayerPagePort } from '../input/playerPage'
import type { Messages } from '../i18n/messages'
import { useArming } from './useArming'

/** From five options on, the one backing out counted, they are drawn smaller and closer, so that more fit above the text box. */
const COMPACT_FROM = 5

/** For a timed choice: the time left and the whole time, which the bar shows running out. */
export interface ChoiceTime {
    leftMs: number
    limitMs: number
}

export interface ChoiceMenuDependencies {
    choice: () => StoredChoice
    time: () => ChoiceTime | null | undefined
    scheduler: Scheduler
    page: Pick<PlayerPagePort, 'listenToInputs'>
    /** Where the menu's buttons stand, in order: the listed options, then the one backing out; null for one not drawn. */
    buttonBoxes: () => readonly (Box | null)[]
    /** The place of the button with the keyboard focus, in the same order: -1 for none. */
    focusedButton: () => number
    /** Whether the arrows are the menu's: no panel covers it. */
    takesKeys: () => boolean
    /** The place of the option to select once the options take clicks (`useRememberedOption`), null for none, the first option then taking the focus. */
    selectedIndex: () => number | null
    /** Gives the keyboard focus to the button at this place: the listed options, then the one backing out. */
    focusOption: (index: number) => void
    choose: (optionId: string) => void
    text: () => Messages['player']
    /** At a choice picked on cards, the move the card picked is for: the option picked just before, such as « Wren strikes ». Null for none. */
    move: () => string | null
    /**
     * `, buttons stay`: the choice came back while the staging after the pick still plays. Its options stay in
     * view, and in focus, but take no press until it is over.
     */
    isHeld: () => boolean
}

export interface ChoiceMenu {
    /** The options listed: all but the one that backs out, and none for a choice picked on cards. */
    listedOptions: ComputedRef<readonly StoredChoiceOption[]>
    /** The option that backs out, `[cancel]`, drawn apart as a small button. Null for none. */
    cancelOption: ComputedRef<StoredChoiceOption | null>
    /**
     * At a choice picked on cards, which shows no option of its own: how to pick a card, after the move it is for where
     * one was picked just before. Null at any other choice.
     */
    targetPrompt: ComputedRef<string | null>
    /** Whether the options take clicks yet. */
    isArmed: Readonly<Ref<boolean>>
    isCompact: ComputedRef<boolean>
    /**
     * `[choice: Action below]`: the options side by side where the text box stands, leaving the middle
     * of the stage to the pictures. They make a row of up to three, two by two for four, then three or
     * four columns.
     */
    columnsBelow: ComputedRef<number>
    /** The style of the bar running out, while the time runs. */
    timeBarStyle: ComputedRef<Record<string, string> | undefined>
    /** The option taken when the time runs out, while it runs: it carries the bar and a clock, so that waiting says what it picks. */
    waitedOptionId: ComputedRef<string | null>
    /** The label a screen reader gives an option: the waited option's says it is taken when the time runs out; others have none. */
    ariaLabelOf: (optionId: string) => string | undefined
    /** Picks an option once armed, and while it is not held. */
    choose: (optionId: string) => void
    /**
     * The arrows move the focus from button to button the way they stand (`boxToward`), the one backing out
     * included, and enter the menu when no button has it: going down or right on the first option, up or left on the
     * last. Enter or Space picks the focused one, as on any button, but not as it repeats, held down. At a choice
     * on cards, the cards take the arrows. Whether the key was taken: its default is then cancelled.
     */
    pressKey: (press: KeyPress) => boolean
    /**
     * Starts the arming delay and listens to the page's keys, both stopped with the scope. Once armed, the
     * selected option takes the focus, or the first without one; once a hold is over, the selected option takes
     * it back. Neither, once the arrows moved it.
     */
    start: () => void
}

/** A choice's options as a menu: when they take clicks, how they are laid out and which the time takes. */
export function useChoiceMenu(dependencies: ChoiceMenuDependencies): ChoiceMenu {
    const { choice, time } = dependencies
    const listedOptions = computed(() => choice().onCards === undefined ? choice().options.filter(option => option.cancel !== true) : [])
    const timeBarStyle = computed(() => {
        const running = time()

        return running == null ? undefined : {
            '--time-left': String(running.leftMs / running.limitMs),
            animationDuration: `${String(running.leftMs)}ms`,
        }
    })
    const waitedOptionId = computed(() =>
        timeBarStyle.value === undefined ? null : (choice().options.find(option => option.timeout === true)?.id ?? null))
    let stopListening = () => {}
    let hasMovedFocus = false

    function pressKey(press: KeyPress): boolean {
        // A key held down from the pages before would otherwise press the selected option as it repeats.
        if (press.isRepeat && press.focus === 'button' && BUTTON_KEYS.has(press.code)) {
            return true
        }
        const direction = ARROW_DIRECTIONS[press.code]
        const boxes = dependencies.buttonBoxes()

        if (direction === undefined || boxes.length === 0 || choice().onCards !== undefined || !dependencies.takesKeys()) {
            return false
        }
        const focusedIndex = dependencies.focusedButton()
        const isForward = direction === 'down' || direction === 'right'

        hasMovedFocus = true
        dependencies.focusOption(focusedIndex === -1
            ? (isForward ? 0 : Math.max(listedOptions.value.length - 1, 0))
            : boxToward(boxes, focusedIndex, direction))
        return true
    }

    /** The place among the listed options of the option selected, -1 for none or for the option backing out. */
    function selectedListedIndex(): number {
        const selectedIndex = dependencies.selectedIndex()
        const selectedId = selectedIndex === null ? undefined : choice().options[selectedIndex]?.id

        return listedOptions.value.findIndex(option => option.id === selectedId)
    }

    /** As the options arm: the selected option takes the focus, or the first without one, so that Enter picks at once. */
    function focusOpening() {
        const listedIndex = selectedListedIndex()

        if (!hasMovedFocus && listedOptions.value.length > 0) {
            dependencies.focusOption(Math.max(listedIndex, 0))
        }
    }

    const { isArmed, rearm } = useArming(dependencies.scheduler, focusOpening)

    // The option picked keeps the focus through a hold. When the choice comes back without it, the selected place takes the focus.
    watch(dependencies.isHeld, isHeld => {
        if (isHeld) {
            hasMovedFocus = false
        } else if (isArmed.value && !hasMovedFocus) {
            const listedIndex = selectedListedIndex()

            if (listedIndex !== -1) {
                dependencies.focusOption(listedIndex)
            }
        }
    })

    function start() {
        rearm()
        // The menu listens to keys only: the player's view has the mouse buttons.
        stopListening = dependencies.page.listenToInputs({ pressKey, pressButton: () => false, releaseButton: () => false })
    }

    onScopeDispose(() => stopListening())

    return {
        isArmed,
        listedOptions,
        cancelOption: computed(() => choice().options.find(option => option.cancel === true) ?? null),
        targetPrompt: computed(() => {
            const move = dependencies.move()

            return choice().onCards === undefined ? null
                : move === null ? dependencies.text().targetPrompt
                    : dependencies.text().targetPromptForMove({ move })
        }),
        isCompact: computed(() => listedOptions.value.length > 0 && choice().options.length >= COMPACT_FROM),
        columnsBelow: computed(() => {
            const count = listedOptions.value.length

            return count <= 3 ? count : count === 4 ? 2 : count <= 6 ? 3 : 4
        }),
        timeBarStyle,
        waitedOptionId,
        ariaLabelOf: optionId => {
            const waited = optionId === waitedOptionId.value ? choice().options.find(option => option.id === optionId) : undefined

            return waited === undefined ? undefined : dependencies.text().takenWhenTimeRunsOut({ option: waited.text })
        },
        choose: optionId => {
            if (isArmed.value && !dependencies.isHeld()) {
                dependencies.choose(optionId)
            }
        },
        pressKey,
        start,
    }
}
