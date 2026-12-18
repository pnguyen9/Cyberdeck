import type { StoredChoice } from '@cyberdeck/core'
import { computed, onScopeDispose, readonly, ref, type ComputedRef, type Ref } from 'vue'
import type { FocusStep } from '../app/useDialogFocus'
import type { KeyPress } from '../input/usePlayerInput'
import type { ScheduledTask, Scheduler } from '../ports/timers'
import type { PlayerPagePort } from '../input/playerPage'
import type { Messages } from '../i18n/messages'

/**
 * Players press keys and click quickly to get through text. Options start unfocused and ignore
 * clicks for a moment, so that a press meant for the previous page never picks an option.
 */
export const ARMING_DELAY_MILLISECONDS = 400

/** From five options on, they are drawn smaller and closer, so that more fit above the text box. */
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
    /** Moves the keyboard focus through the option buttons drawn. */
    stepOptionFocus: (move: FocusStep) => void
    choose: (optionId: string) => void
    text: () => Messages['player']
}

export interface ChoiceMenu {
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
    /** Picks an option once armed. */
    choose: (optionId: string) => void
    /**
     * Up and down arrows focus the options, and the first press enters the menu. Enter or Space then
     * picks, as on any button. Left and right stay free for going back and forward. Whether the key was
     * taken: its default is then cancelled.
     */
    pressKey: (press: KeyPress) => boolean
    /** Starts the arming delay and listens to the page's keys, both stopped with the scope. */
    start: () => void
}

/** A choice's options as a menu: when they take clicks, how they are laid out and which the time takes. */
export function useChoiceMenu(dependencies: ChoiceMenuDependencies): ChoiceMenu {
    const { choice, time } = dependencies
    const isArmed = ref(false)
    const timeBarStyle = computed(() => {
        const running = time()

        return running == null ? undefined : {
            '--time-left': String(running.leftMs / running.limitMs),
            animationDuration: `${String(running.leftMs)}ms`,
        }
    })
    const waitedOptionId = computed(() =>
        timeBarStyle.value === undefined ? null : (choice().options.find(option => option.timeout === true)?.id ?? null))
    let armingTimer: ScheduledTask | undefined
    let stopListening = () => {}

    function pressKey(press: KeyPress): boolean {
        const step = { ArrowDown: 1, ArrowUp: -1 }[press.code]
        const count = choice().options.length

        if (step === undefined || count === 0) {
            return false
        }
        dependencies.stepOptionFocus({ step, enteringIndex: step > 0 ? 0 : count - 1, wraps: true })
        return true
    }

    function start() {
        armingTimer = dependencies.scheduler.start(() => {
            isArmed.value = true
        }, ARMING_DELAY_MILLISECONDS)
        // The menu listens to keys only: the player's view has the mouse buttons.
        stopListening = dependencies.page.listenToInputs({ pressKey, pressButton: () => false, releaseButton: () => false })
    }

    onScopeDispose(() => {
        armingTimer?.cancel()
        stopListening()
    })

    return {
        isArmed: readonly(isArmed),
        isCompact: computed(() => choice().options.length >= COMPACT_FROM),
        columnsBelow: computed(() => {
            const count = choice().options.length

            return count <= 3 ? count : count === 4 ? 2 : count <= 6 ? 3 : 4
        }),
        timeBarStyle,
        waitedOptionId,
        ariaLabelOf: optionId => {
            const waited = optionId === waitedOptionId.value ? choice().options.find(option => option.id === optionId) : undefined

            return waited === undefined ? undefined : dependencies.text().takenWhenTimeRunsOut({ option: waited.text })
        },
        choose: optionId => {
            if (isArmed.value) {
                dependencies.choose(optionId)
            }
        },
        pressKey,
        start,
    }
}
